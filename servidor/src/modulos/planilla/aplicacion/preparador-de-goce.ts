import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { complementoDelGoce } from '../dominio/vacaciones/complemento-del-goce.js';
import type { ReciboHistorico } from '../dominio/calculo/finiquito/tipos.js';
import { aTexto } from '../dominio/calculo/fraccion.js';
import type { TipoDePago } from '../dominio/datos-de-puesto.js';
import type { SalarioDeLaCondicion } from '../dominio/vacaciones/reglas-del-goce.js';
import { TrabajadorSinCondicionEnLaFecha } from '../dominio/errores-de-novedad.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import { avisosDeLosDias } from '../dominio/vacaciones/avisos-del-goce.js';
import { calcularDiasDelGoce, DIAS_MAXIMOS_DEL_GOCE, type DiasDelGoce } from '../dominio/vacaciones/dias-del-goce.js';
import { parteDelGoce, saldoDeVacaciones } from '../dominio/vacaciones/saldo-a-la-fecha.js';
import type { GoceCalculadoDto, SolicitudDeGoce } from './dto/goce.dto.js';
import { condicionDelGoce, entradaDelGoce, type DatosParaLaEntradaDelGoce } from './entrada-del-goce.js';
import { diarioPorFecha } from './diario-por-fecha.js';
import { avisosDelDiario, pagoDto } from './pago-del-goce.js';
import { avisoDelSeptimo, type SeptimosDelGoce } from './septimos-del-goce.js';
import type { DiarioDelGoce } from '../dominio/vacaciones/diario-del-goce.js';
import type { CondicionDeLaFecha } from './puertos/puertos-de-novedades.js';
import type {
  CalendarioDelGoce,
  ConsultasDeGoces,
  OrdinariaDelGoce,
  PoliticaDeGoce,
  PoliticasDeGoce,
} from './puertos/puertos-de-vacaciones.js';
import type { ValoradorDelGoce } from './valorador-del-goce.js';

export interface DependenciasDelPreparadorDeGoce {
  valorador: Pick<ValoradorDelGoce, 'condicion' | 'datos' | 'diario'>;
  politicasDeGoce: PoliticasDeGoce;
  calendario: CalendarioDelGoce;
  goces: ConsultasDeGoces;
  septimos: Pick<SeptimosDelGoce, 'de'>;
}

/** Al calcular un goce no hay planilla propia cuyas líneas dejar fuera de lo pagado. */
const SIN_PLANILLA = '00000000-0000-0000-0000-000000000000';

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
  /** Cobra solo comisión y no hay de qué sacar el promedio. */
  sinPromedioDeComision: boolean;
  /** Las ordinarias calculadas o aprobadas que tocan esos días o ya pagaron algo de ellos. */
  ordinarias: OrdinariaDelGoce[];
  salarios: SalarioDeLaCondicion[];
}

interface Lectura {
  condicion: CondicionDeLaFecha;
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
    const diario = await this.dependencias.valorador.diario(operador, {
      condicion,
      datos,
      fechas: dias.dias.map(({ fecha }) => fecha),
    });
    const { cruces, ordinarias, salarios } = await this.loYaHecho(solicitud.trabajadorId, dias);
    const goce = diasYSaldo(solicitud, lectura);
    const delSeptimo = await this.faltaDelSeptimo(operador, { solicitud, dias, diario });
    const delComplemento = avisoDelComplemento(solicitud.pago, { diario, datos, dias });
    return {
      goce: { ...goce, cruces, pago: pagoDto(diario) },
      avisosDelPago: [...avisosDelDiario(diario), ...delSeptimo, ...delComplemento],
      condicion,
      tipoDePago: condicionDelGoce(datos.relacion, dias.desde)?.tipoDePago,
      politica,
      recibos: datos.historial.recibos,
      sinPromedioDeComision: diario.avisosDeComision.some(({ codigo }) => codigo === 'comision_sin_historia'),
      finiquitado: await this.dependencias.goces.finiquitado(solicitud.trabajadorId, dias.desde),
      ordinarias,
      salarios,
    };
  }

  /** Lo que quedará por completar del séptimo de las semanas que una ordinaria ya pagó. */
  private async faltaDelSeptimo(
    operador: Operador,
    { solicitud, dias, diario }: { solicitud: SolicitudDeGoce; dias: DiasDelGoce; diario: DiarioDelGoce },
  ) {
    const { pago, trabajadorId } = solicitud;
    if (pago === 'con_su_sueldo') return [];
    const goce = {
      trabajadorId,
      fechas: dias.dias.map(({ fecha }) => fecha),
      diarios: new Map(diarioPorFecha(diario.tramos)),
      registradoEn: new Date(),
      planillaId: SIN_PLANILLA,
    };
    return avisoDelSeptimo(pago, await this.dependencias.septimos.de(operador, goce));
  }

  /** Lo anotado, lo calculado y lo pactado que se cruza con los días del goce. */
  private async loYaHecho(trabajadorId: string, dias: DiasDelGoce) {
    const { goces } = this.dependencias;
    return {
      cruces: await goces.cruces(trabajadorId, dias),
      ordinarias: await goces.ordinarias(trabajadorId, dias),
      salarios: await goces.salarios(trabajadorId, dias),
    };
  }

  private async leer(operador: Operador, solicitud: SolicitudDeGoce): Promise<Lectura> {
    const { valorador, calendario, politicasDeGoce } = this.dependencias;
    const { trabajadorId, primerDia } = solicitud;
    const condicion = await valorador.condicion(solicitud);
    const rango = { desde: primerDia, hasta: sumarDias(primerDia, 2 * DIAS_MAXIMOS_DEL_GOCE) };
    const suyo = await calendario.de(trabajadorId, rango);
    if (!suyo) throw new TrabajadorSinCondicionEnLaFecha();
    const datos = await valorador.datos(operador, solicitud);
    const dias = calcularDiasDelGoce({
      primerDia,
      diasHabiles: Number(solicitud.diasHabiles),
      fechaAncla: suyo.fechaAncla,
      diasDeLaSemana: datos.politica.divisorDelSeptimo ?? 6,
      asuetos: suyo.asuetos,
      sabadoLibre: solicitud.sabadoNoSeTrabaja,
    });
    return { condicion, dias, datos, politica: await politicasDeGoce.leer(operador) };
  }
}

/** A quien goza «con su sueldo» y se le queda debiendo, cuánto es el complemento (PL-COM-e). */
function avisoDelComplemento(
  pago: SolicitudDeGoce['pago'],
  { diario, datos, dias }: { diario: DiarioDelGoce; datos: DatosParaLaEntradaDelGoce; dias: DiasDelGoce },
): GoceCalculadoDto['avisos'] {
  if (pago !== 'con_su_sueldo') return [];
  const fechas = dias.dias.map(({ fecha }) => fecha);
  const monto = complementoDelGoce(diario, { recibos: datos.historial.recibos, fechas });
  return monto === 0 ? [] : [{ codigo: 'goce_con_complemento', detalle: deCentavos(monto) }];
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
