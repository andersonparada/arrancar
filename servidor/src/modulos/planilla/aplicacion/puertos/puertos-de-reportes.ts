import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeReporte, FiltroReservado, FilaDeReporte } from '../dto/reporte.dto.js';
import type {
  PersonaDeContingencia,
  PoliticaDeContingencia,
  ReciboSinCotizar,
} from '../reportes/contingencia/hechos-de-contingencia.js';

/** El mes en que se cuenta el ISR retenido de cada planilla (configuración `planilla.isr.mes_de_retencion`). */
export type CriterioDelMesDelIsr = 'pago' | 'devengo';

/** El ISR retenido por mes que el usuario ve, si es solo una parte de lo de la empresa y lo aprobado que aún no se paga. */
export interface LecturaDelIsr {
  /** Mes, recibos, retenido y devoluciones visibles, `deLaEmpresa`, pagado a la SAT y fecha del pago. */
  meses: FilaDeReporte[];
  /** Verdadero cuando el usuario no ve la empresa entera (lo decide su alcance, no las cifras). */
  parcial: boolean;
  /** Quien ve la empresa entera obtuvo una suma distinta de `isr_retenido_del_mes`: se avisa y no se oculta nada. */
  descuadre: boolean;
  sinPagar: { recibos: number; monto: string };
}

/** Lo de la política de la empresa que cambia lo que lee la contingencia de los datos de la planilla. */
export interface OpcionesDeContingencia {
  provisionar: boolean;
  /** Días pagados sin DPI por persona y año calendario (`planilla.sin_dpi.dias_por_anio`). */
  diasSinDpiPorAnio: number;
}

/**
 * Lo que los reportes de §13 leen. Cada método devuelve filas con las claves de las columnas de su reporte y
 * respeta el alcance del usuario (localidades y grupos de pago que ve).
 */
export interface ConsultasDeReportes {
  libroDeSalarios(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  resumenDelIgss(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  datosIncompletos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  sueldosNoDeducibles(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  /** Los avisos de la contingencia que salen de los datos de la planilla; las cuotas de quien no cotizó las suma el caso de uso. */
  contingenciaDePlanilla(filtro: FiltroDeReporte, opciones: OpcionesDeContingencia): Promise<FilaDeReporte[]>;
  recibosSinCotizar(filtro: FiltroDeReporte): Promise<ReciboSinCotizar[]>;
  /** Las personas con sus relaciones y el estado del finiquito de cada una al corte. */
  personasParaContingencia(corte: string): Promise<PersonaDeContingencia[]>;
  costoDeLaManoDeObra(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  saldosDeProvisiones(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  sueldosPagadosYPorPagar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  /** Los retiros de efectivo abiertos al corte: monto, repartido y entregado (de los recibos que el usuario ve) y días abierto. */
  retirosAbiertos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  /** ¿El usuario tiene alcance total sobre las localidades y los grupos de pago? De eso depende «parcial». */
  veLaEmpresaEntera(): Promise<boolean>;
  isrRetenidoPorMes(filtro: FiltroDeReporte, criterio: CriterioDelMesDelIsr): Promise<LecturaDelIsr>;
  finiquitosDelPeriodo(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  descuentosCondonados(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  /** Condonaciones anuladas y descuentos anulados por error: se muestran aparte y no suman. */
  anuladosPorError(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  registradoYPagadoPorLaMisma(filtro: FiltroReservado): Promise<FilaDeReporte[]>;
  perdonadoOAnuladoPorLaMisma(filtro: FiltroReservado): Promise<FilaDeReporte[]>;
  /** Anticipos entregados sin firma ni huella en el sistema (anteriores o cargados por Excel). */
  anticiposSinConstancia(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  /** Reintegros y condonaciones sin pagar o sin tomar de personas con la relación terminada. */
  deudasDeDescuentosDeQuienSeFue(filtro: FiltroReservado): Promise<FilaDeReporte[]>;
  anticiposPorPagar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  reintegrosPorPagar(filtro: FiltroReservado): Promise<FilaDeReporte[]>;
  reintegrosSinTomar(filtro: FiltroReservado): Promise<FilaDeReporte[]>;
  condonacionesSinTomar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
}

export interface LectorDePoliticaDeAnticipos {
  /** `planilla.anticipos.dias_por_pagar_para_avisar`. */
  diasPorPagarParaAvisar(operador: Operador): Promise<number>;
}

/** Lee de la configuración el criterio del mes del ISR. */
export interface PoliticaDelMesDelIsr {
  criterio(operador: Operador): Promise<CriterioDelMesDelIsr>;
}

/** Lee de la configuración lo que cambia la contingencia: días para pagar el finiquito, sin actividad, C16 y las naturalezas. */
export interface LectorDePoliticaDeContingencia {
  leer(operador: Operador): Promise<PoliticaDeContingencia>;
}
