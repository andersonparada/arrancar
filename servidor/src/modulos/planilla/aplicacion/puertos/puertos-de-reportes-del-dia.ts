import type { FilaDeReporte, FiltroDeReporte } from '../dto/reporte.dto.js';

/** Lo que leen los reportes de El día de la cuadrilla, con el alcance del usuario. */
export interface ConsultasDeReportesDelDia {
  trabajoPorDia(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  complementos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
}
