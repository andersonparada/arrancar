import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeReporte, FilaDeReporte } from '../dto/reporte.dto.js';
import type {
  PersonaDeContingencia,
  PoliticaDeContingencia,
  ReciboSinCotizar,
} from '../reportes/contingencia/hechos-de-contingencia.js';

/** El mes en que se cuenta el ISR retenido de cada planilla (configuración `planilla.isr.mes_de_retencion`). */
export type CriterioDelMesDelIsr = 'pago' | 'devengo';

/** El ISR retenido por mes que el usuario ve, si es solo una parte de lo de la empresa y lo aprobado que aún no se paga. */
export interface LecturaDelIsr {
  /** Mes, recibos, retenido visible, `deLaEmpresa`, pagado a la SAT y fecha del pago. */
  meses: FilaDeReporte[];
  parcial: boolean;
  sinPagar: { recibos: number; monto: string };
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
  contingenciaDePlanilla(filtro: FiltroDeReporte, opciones: { provisionar: boolean }): Promise<FilaDeReporte[]>;
  recibosSinCotizar(filtro: FiltroDeReporte): Promise<ReciboSinCotizar[]>;
  /** Las personas con sus relaciones y el estado del finiquito de cada una al corte. */
  personasParaContingencia(corte: string): Promise<PersonaDeContingencia[]>;
  costoDeLaManoDeObra(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  saldosDeProvisiones(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  sueldosPagadosYPorPagar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  isrRetenidoPorMes(filtro: FiltroDeReporte, criterio: CriterioDelMesDelIsr): Promise<LecturaDelIsr>;
  finiquitosDelPeriodo(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
}

/** Lee de la configuración el criterio del mes del ISR. */
export interface PoliticaDelMesDelIsr {
  criterio(operador: Operador): Promise<CriterioDelMesDelIsr>;
}

/** Lee de la configuración lo que cambia la contingencia: días para pagar el finiquito, sin actividad, C16 y las naturalezas. */
export interface LectorDePoliticaDeContingencia {
  leer(operador: Operador): Promise<PoliticaDeContingencia>;
}
