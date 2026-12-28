import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import { aTexto } from '../dominio/calculo/fraccion.js';
import type { TipoDePago } from '../dominio/datos-de-puesto.js';
import { TrabajadorSinCondicionEnLaFecha } from '../dominio/errores-de-novedad.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import { avisosDeLosDias } from '../dominio/vacaciones/avisos-del-goce.js';
import { diarioDelGoce, type DiarioDelGoce } from '../dominio/vacaciones/diario-del-goce.js';
import { calcularDiasDelGoce, DIAS_MAXIMOS_DEL_GOCE, type DiasDelGoce } from '../dominio/vacaciones/dias-del-goce.js';
import { parteDelGoce, saldoDeVacaciones } from '../dominio/vacaciones/saldo-a-la-fecha.js';
import { leerCifrasDeFiniquito } from './armador-de-finiquito.js';
import type { GoceCalculadoDto, SolicitudDeGoce } from './dto/goce.dto.js';
import {
  cierreDeLaVentana,
  condicionDelGoce,
  entradaDelGoce,
  type DatosParaLaEntradaDelGoce,
} from './entrada-del-goce.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import { avisosDelDiario, pagoDto, pisosPorFecha } from './pago-del-goce.js';
import type { LectorDeDepartamentosDeLocalidades } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { LectorDeHistorialDeFiniquito, PoliticasDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { CondicionDeLaFecha, ConsultasDeNovedades } from './puertos/puertos-de-novedades.js';
import type { LectorDeRelacionDeLaPersona } from './puertos/puertos-de-pagos-de-prestacion.js';
import type {
  CalendarioDeLaPersona,
  CalendarioDelGoce,
  ConsultasDeGoces,
  PoliticaDeGoce,
  PoliticasDeGoce,
} from './puertos/puertos-de-vacaciones.js';

export interface DependenciasDelPreparadorDeGoce {
  consultas: Pick<ConsultasDeNovedades, 'condicionDeLaFecha'>;
  relaciones: LectorDeRelacionDeLaPersona;
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial'>;
  politicas: PoliticasDeFiniquito;
  politicasDeGoce: PoliticasDeGoce;
  cifras: Pick<LectorDeCifras, 'parametro' | 'salarioMinimo' | 'circunscripcionDe'>;
  calendario: CalendarioDelGoce;
  departamentos: LectorDeDepartamentosDeLocalidades;
  goces: ConsultasDeGoces;
}

/** El goce calculado y lo que hace falta para decidir si se registra. */
export interface GocePreparado {
  /** Con el pago y sus avisos: quien lo muestra decide si el usuario ve montos. */
  goce: GoceCalculadoDto;
  avisosDelPago: GoceCalculadoDto['avisos'];
  condicion: CondicionDeLaFecha;
  tipoDePago: TipoDePago | undefined;
  politica: PoliticaDeGoce;
  recibos: ReciboHistorico[];
  finiquitado: boolean;
}

/** La historia no depende de ninguna planilla: se lee toda. */
const SIN_PLANILLA = '00000000-0000-0000-0000-000000000000';
const SIN_HISTORIAL = { recibos: [], pagos: [], goces: [], provisiones: [] };

interface Lectura {
  condicion: CondicionDeLaFecha;
  calendario: CalendarioDeLaPersona;
  dias: DiasDelGoce;
  datos: DatosParaLaEntradaDelGoce;
  politica: PoliticaDeGoce;
}

/**
 * Calcula un goce: sus días calendario desde el primer día y los hábiles, el saldo, lo que correspondería pagar y lo que
 * se cruza con él. No guarda nada.
 */
export class PreparadorDeGoce {
  constructor(private readonly dependencias: DependenciasDelPreparadorDeGoce) {}

  /**
   * @throws TrabajadorSinCondicionEnLaFecha si ese día no trabaja en la empresa o el usuario no la ve.
   * @throws GoceInvalido si los días no sirven.
   */
  async preparar(operador: Operador, solicitud: SolicitudDeGoce): Promise<GocePreparado> {
    const lectura = await this.leer(operador, solicitud);
    const { dias, datos, politica, condicion } = lectura;
    const diario = await this.diario(lectura);
    const cruces = await this.dependencias.goces.cruces(solicitud.trabajadorId, dias);
    return {
      goce: { ...diasYSaldo(solicitud, lectura), cruces, pago: pagoDto(diario) },
      avisosDelPago: avisosDelDiario(diario),
      condicion,
      tipoDePago: condicionDelGoce(datos.relacion, dias.desde)?.tipoDePago,
      politica,
      recibos: datos.historial.recibos,
      finiquitado: await this.dependencias.goces.finiquitado(solicitud.trabajadorId, dias.desde),
    };
  }

  private async leer(operador: Operador, solicitud: SolicitudDeGoce): Promise<Lectura> {
    const { consultas, calendario, politicasDeGoce } = this.dependencias;
    const { trabajadorId, primerDia } = solicitud;
    const condicion = await consultas.condicionDeLaFecha(trabajadorId, primerDia);
    const rango = { desde: primerDia, hasta: sumarDias(primerDia, 2 * DIAS_MAXIMOS_DEL_GOCE) };
    const suyo = condicion && (await calendario.de(trabajadorId, rango));
    if (!condicion || !suyo) throw new TrabajadorSinCondicionEnLaFecha();
    const datos = await this.datosDeLaEntrada(operador, solicitud);
    const dias = calcularDiasDelGoce({
      primerDia,
      diasHabiles: Number(solicitud.diasHabiles),
      fechaAncla: suyo.fechaAncla,
      diasDeLaSemana: datos.politica.divisorDelSeptimo ?? 6,
      asuetos: suyo.asuetos,
      sabadoLibre: solicitud.sabadoNoSeTrabaja,
    });
    return { condicion, calendario: suyo, dias, datos, politica: await politicasDeGoce.leer(operador) };
  }

  private async datosDeLaEntrada(operador: Operador, solicitud: SolicitudDeGoce): Promise<DatosParaLaEntradaDelGoce> {
    const { relaciones, historial, politicas, cifras } = this.dependencias;
    const { trabajadorId, primerDia } = solicitud;
    const buscada = { trabajadorId, desde: primerDia, hasta: primerDia, fechaDelPago: primerDia };
    const relacion = await relaciones.queCubre(buscada);
    if (!relacion) throw new TrabajadorSinCondicionEnLaFecha();
    const leido = (await historial.historial(SIN_PLANILLA, [trabajadorId])).get(trabajadorId);
    return {
      relacion,
      primerDia,
      historial: leido ?? SIN_HISTORIAL,
      politica: await politicas.leer(operador),
      cifras: await leerCifrasDeFiniquito(cifras, primerDia),
    };
  }

  private async diario({ condicion, calendario, dias, datos, politica }: Lectura): Promise<DiarioDelGoce> {
    const { cifras, departamentos } = this.dependencias;
    const codigos = await departamentos.codigos([calendario.localidadId]);
    const fechas = await pisosPorFecha(cifras, {
      fechas: dias.dias.map(({ fecha }) => fecha),
      condicion: {
        unidadDelSalario: condicionDelGoce(datos.relacion, dias.desde)?.unidadDelSalario ?? null,
        jornada: condicion.jornada,
        horasSemanales: condicion.horasSemanales,
      },
      actividad: datos.relacion.actividad,
      departamento: codigos.get(calendario.localidadId) ?? null,
    });
    const cierre = cierreDeLaVentana(datos.relacion.antiguedadDesde, dias.desde);
    const entrada = entradaDelGoce(datos, cierre);
    return diarioDelGoce({ entrada, fechas, conElMayor: politica.diarioTrasAumento === 'el_mayor' });
  }
}

/** Los días, el saldo a la fecha, qué parte es y los avisos que no hablan de dinero. */
function diasYSaldo(solicitud: SolicitudDeGoce, { dias, datos }: Lectura) {
  const entrada = entradaDelGoce(datos, dias.desde);
  const { antiguedadDesde } = entrada;
  const primerDia = dias.desde;
  const saldo = saldoDeVacaciones(entrada);
  const parte = parteDelGoce(entrada.goces, { antiguedadDesde, primerDia });
  const diasHabiles = solicitud.diasHabiles;
  return {
    primerDia,
    ultimoDia: dias.hasta,
    regreso: dias.regreso,
    diasCalendario: dias.diasCalendario,
    diasHabiles,
    dias: dias.dias,
    saldo: saldo && aTexto(saldo),
    parte,
    avisos: avisosDeLosDias({ antiguedadDesde, primerDia, diasHabiles, saldo, parte }),
  };
}
