import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  esFormularioConRemanente,
  llevaCalculoDeRemanente,
} from '../../../dominio/periodos/remanentes-de-retenciones.js';
import { PeriodoDeclaradoEnElLibro } from '../../../dominio/eventos.js';
import { PeriodoYaDeclarado } from '../../../dominio/periodos/errores-de-periodos.js';
import { diferenciaDeFotos, type FotoDelPeriodo } from '../../../dominio/periodos/foto-del-periodo.js';
import {
  eventoDeLaDeclaracion,
  exigirFechaDePresentacion,
  exigirPeriodoTerminado,
  formularioDelRegimen,
  numeroDeFormularioValido,
  type FormularioDeDeclaracion,
} from '../../../dominio/periodos/reglas-de-declaracion.js';
import { dtoDeDeclaracion, dtoDePeriodo, type ResultadoDeCambioDePeriodoDto } from '../../dto/periodo.dto.js';
import type { DeclaracionGuardada } from '../../puertos/puertos-de-periodos.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';
import { sumarMeses } from '../../../dominio/periodo-del-libro.js';
import { periodoDelLibro } from '../libro/consultar-libro.js';
import { fotoDelPeriodoDeHoy, type DependenciasDePeriodos } from './dependencias-de-periodos.js';
import { loAnotadoDelMes } from './lo-anotado-del-mes.js';
import { remanenteAnteriorDelPeriodo, type SaldosEscritos } from './remanentes-del-periodo.js';
import { motivoDeLosPendientes } from './motivo-de-los-pendientes.js';
import { revisionDelPeriodo } from './revision-del-periodo.js';

interface Dependencias extends DependenciasDePeriodos {
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
}

export interface PeticionDeDeclaracion {
  periodo: string;
  /** Sin él: el que corresponde al régimen del período (SAT-2237, SAT-2046 o sin formulario). */
  formulario?: FormularioDeDeclaracion | undefined;
  numeroDeFormulario?: string | undefined;
  /** Sin ella: hoy. */
  fechaDePresentacion?: string | undefined;
  /**
   * El remanente de retenciones (o el saldo de constancias) con que empieza el período, en quetzales. Solo vale cuando
   * el mes previo no dejó un cierre calculado (el primer mes, un mes sin ventas, otro formulario...); vacío es «no lo
   * cambié» y cero es un dato.
   */
  remanenteDeRetencionesAnterior?: string | undefined;
  /** El remanente del crédito fiscal del mes anterior, en quetzales; vale en las mismas condiciones que el de retenciones (no cuenta en el SAT-2046). */
  remanenteDeCreditoAnterior?: string | undefined;
  /** Por qué se declara con facturas electrónicas pendientes; sin pendientes no se guarda. */
  motivo?: string | undefined;
}

/** Lo que el usuario escribió como saldos con que empieza el período; sin nada escrito, `undefined`. */
function saldosEscritos(peticion: PeticionDeDeclaracion): SaldosEscritos | undefined {
  const { remanenteDeRetencionesAnterior: retenciones, remanenteDeCreditoAnterior: credito } = peticion;
  if (retenciones === undefined && credito === undefined) return undefined;
  return {
    retencionesCentavos: retenciones === undefined ? undefined : aCentavos(retenciones),
    creditoCentavos: credito === undefined ? undefined : aCentavos(credito),
  };
}

interface EntradaDeGuardado {
  periodo: string;
  datos: Omit<Awaited<ReturnType<DeclararPeriodo['datosDeLaDeclaracion']>>, 'sinCalculo'>;
  escrito: SaldosEscritos | undefined;
  sinCalculo: boolean;
  motivo: string | null;
}

/**
 * Declara un período terminado: guarda en el historial (solo agregar) el número del formulario, la fecha y la foto de
 * los totales del libro, y lo marca declarado. Funciona siempre; el bloqueo de registros es aparte. Una declaración
 * posterior es una rectificación y trae la diferencia contra la anterior. Toma la fila del período con `for update`:
 * un registro en curso termina antes o espera.
 */
export class DeclararPeriodo {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws PeriodoSinTerminar, PeriodoYaDeclarado (con el bloqueo encendido: se reabre primero),
   *   FechaDePresentacionInvalida o NumeroDeFormularioInvalido.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeDeclaracion): Promise<ResultadoDeCambioDePeriodoDto> {
    const periodo = periodoDelLibro(peticion.periodo);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const resultado = await this.declarar(operador, peticion, periodo);
      const rectificacion = resultado.declaracion.evento === 'rectificacion';
      await publicadorEventos.publicar([
        new PeriodoDeclaradoEnElLibro({ empresaId: operador.empresaId, periodo, rectificacion }),
      ]);
      return resultado;
    });
  }

  private async declarar(
    operador: Operador,
    peticion: PeticionDeDeclaracion,
    periodo: string,
  ): Promise<ResultadoDeCambioDePeriodoDto> {
    const { periodos, ajuste, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    exigirPeriodoTerminado(periodo, hoy);
    const fila = await periodos.bloquear(operador.empresaId, periodo);
    if (fila.estado === 'declarado' && (await ajuste.encendido())) throw new PeriodoYaDeclarado(periodo);
    const { sinCalculo, ...datos } = await this.datosDeLaDeclaracion(operador, { ...peticion, periodo }, hoy);
    const { revision, motivo } = await this.revisar(operador, periodo, peticion.motivo);
    const entrada = { periodo, datos, escrito: saldosEscritos(peticion), sinCalculo, motivo };
    const guardada = await this.guardar(operador, entrada);
    await periodos.marcarDeclarado(operador.empresaId, periodo, operador.usuarioId);
    const declarado = await periodos.buscar(periodo);
    const avisos = revision.map((aviso) => aviso.mensaje);
    const sinSaldo = guardada.foto?.saldosIniciales?.aviso;
    if (sinSaldo) avisos.push(sinSaldo);
    return {
      periodo: dtoDePeriodo(periodo, { fila: declarado, ultima: guardada, hoy }),
      declaracion: dtoDeDeclaracion(guardada, true),
      avisos,
    };
  }

  /** Lo que hay que mirar antes de declarar y, si hay facturas pendientes, el motivo que las acompaña. */
  private async revisar(operador: Operador, periodo: string, escrito: string | undefined) {
    const revision = await revisionDelPeriodo(this.dependencias, operador, periodo);
    return { revision, motivo: motivoDeLosPendientes(revision, escrito) };
  }

  /** El formulario, el número y la fecha ya validados. */
  private async datosDeLaDeclaracion(operador: Operador, peticion: PeticionDeDeclaracion, hoy: string) {
    const vigentes = await this.dependencias.datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, peticion.periodo);
    const regimen = vigentes?.instantanea().regimenIva;
    const formulario = peticion.formulario ?? (regimen ? formularioDelRegimen(regimen) : 'SAT-2237');
    const fecha = peticion.fechaDePresentacion ?? hoy;
    exigirFechaDePresentacion(peticion.periodo, fecha);
    return {
      sinCalculo: !llevaCalculoDeRemanente(regimen),
      formulario,
      numeroDeFormulario: numeroDeFormularioValido(peticion.numeroDeFormulario, formulario),
      fechaDePresentacion: fecha,
    };
  }

  /** Arma la foto con el código del libro, la compara con la declaración anterior y agrega la fila del historial. */
  private async guardar(
    operador: Operador,
    { periodo, datos, escrito, sinCalculo, motivo }: EntradaDeGuardado,
  ): Promise<DeclaracionGuardada> {
    const { periodos } = this.dependencias;
    const foto = await fotoDelPeriodoDeHoy(this.dependencias, operador, {
      periodo,
      remanentes: sinCalculo ? undefined : await this.remanentes(operador, { periodo, ...datos }, escrito),
    });
    const previas = (await periodos.historial(periodo)).filter((declaracion) => declaracion.evento !== 'reapertura');
    const evento = eventoDeLaDeclaracion(previas.length);
    const diferencia = evento === 'rectificacion' ? await this.diferencia(previas.at(-1)!, foto) : null;
    return periodos.agregarDeclaracion(operador.empresaId, {
      ...datos,
      periodo,
      evento,
      tipoDeLibro: foto.tipoDeLibro,
      foto,
      diferencia,
      motivo,
    });
  }

  /** Solo el SAT-2237 y el SAT-2046 llevan remanente de retenciones; el anterior sale de la foto del mes previo. */
  private async remanentes(
    operador: Operador,
    { periodo, formulario }: { periodo: string; formulario: FormularioDeDeclaracion },
    escrito: SaldosEscritos | undefined,
  ) {
    if (!esFormularioConRemanente(formulario)) return undefined;
    const previo = { periodo: sumarMeses(periodo, -1), formulario };
    const anterior = await remanenteAnteriorDelPeriodo(this.dependencias.periodos, {
      periodo,
      formulario,
      escrito,
      loAnotadoDelMesPrevio: () => loAnotadoDelMes(this.dependencias, operador, previo),
    });
    return { formulario, anterior };
  }

  private async diferencia(anterior: DeclaracionGuardada, foto: FotoDelPeriodo) {
    const documentos = await this.dependencias.consultasDelPeriodo.documentosCambiadosDesde(
      anterior.periodo,
      anterior.creadoEn,
    );
    return { contraLaSecuencia: anterior.secuencia, ...diferenciaDeFotos(anterior.foto!, foto), documentos };
  }
}
