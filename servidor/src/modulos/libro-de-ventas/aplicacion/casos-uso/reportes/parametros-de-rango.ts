import { rangoDePeriodos, type RangoDePeriodos } from '../../../dominio/reportes/rango-de-periodos.js';
import type { SolicitudDeReporte } from './definicion-de-reporte.js';

/** Lo que piden los reportes por períodos: el rango de meses. */
export interface ParametrosDeRango {
  rango: RangoDePeriodos;
}

export const parametrosDeRango = (solicitud: SolicitudDeReporte): ParametrosDeRango => ({
  rango: rangoDePeriodos(solicitud.desde, solicitud.hasta),
});

/** `2026-01-a-2026-03`. */
export const sufijoDeRango = ({ rango }: ParametrosDeRango): string =>
  `${rango.desde.slice(0, 7)}-a-${rango.hasta.slice(0, 7)}`;

/** El rango tal como se pidió, que encabeza toda respuesta. */
export const rangoDeLaRespuesta = ({ rango }: ParametrosDeRango) => ({
  desde: rango.desde.slice(0, 7),
  hasta: rango.hasta.slice(0, 7),
});
