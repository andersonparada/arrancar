import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeReporte, FilaDeReporte } from '../dto/reporte.dto.js';

/** El mes en que se cuenta el ISR retenido de cada planilla (configuración `planilla.isr.mes_de_retencion`). */
export type CriterioDelMesDelIsr = 'pago' | 'devengo';

/**
 * Lo que los reportes de §13 leen. Cada método devuelve filas con las claves de las columnas de su reporte y
 * respeta el alcance del usuario (localidades y grupos de pago que ve).
 */
export interface ConsultasDeReportes {
  libroDeSalarios(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  resumenDelIgss(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  datosIncompletos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  sueldosNoDeducibles(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  contingenciaLaboral(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  costoDeLaManoDeObra(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  saldosDeProvisiones(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  sueldosPagadosYPorPagar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  isrRetenidoPorMes(filtro: FiltroDeReporte, criterio: CriterioDelMesDelIsr): Promise<FilaDeReporte[]>;
  finiquitosDelPeriodo(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
}

/** Lee de la configuración el criterio del mes del ISR. */
export interface PoliticaDelMesDelIsr {
  criterio(operador: Operador): Promise<CriterioDelMesDelIsr>;
}
