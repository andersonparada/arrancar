import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import type { FiltroDelReporteDeSolicitudes } from '../../servicios/reporte-de-solicitudes.api';
import type { EstadoDeSolicitud, TipoDeSolicitud } from '../../servicios/solicitudes.api';
import { rangoDelMesActual } from '../comunes/rango-de-fechas';
import { NOMBRE_DE_ESTADO, NOMBRE_DE_TIPO } from './detalles-de-solicitud';

/** Lo que se elige en los filtros del reporte; `null` es «Todos». */
export interface FiltrosDelReporteDeSolicitudes {
  cuentaBancariaId: string | null;
  tipo: TipoDeSolicitud | null;
  estado: EstadoDeSolicitud | null;
  desde: string;
  hasta: string;
}

/** Al abrir: todo, del primer día del mes a hoy. */
export const filtrosDelReportePorOmision = (hoy: Date = new Date()): FiltrosDelReporteDeSolicitudes => ({
  cuentaBancariaId: null,
  tipo: null,
  estado: null,
  ...rangoDelMesActual(hoy),
});

/** Lo que se manda al servidor: solo las fechas son siempre. */
export const filtroDelReporte = (filtros: FiltrosDelReporteDeSolicitudes): FiltroDelReporteDeSolicitudes => ({
  cuentaBancariaId: filtros.cuentaBancariaId ?? undefined,
  tipo: filtros.tipo ?? undefined,
  estado: filtros.estado ?? undefined,
  desde: filtros.desde,
  hasta: filtros.hasta,
});

const conTodos = <Valor extends string>(nombres: Record<Valor, string>) =>
  opcionesDeLista(nombres, true).map((opcion) => (opcion.valor === null ? { ...opcion, texto: 'Todos' } : opcion));

export const OPCIONES_DE_TIPO = conTodos(NOMBRE_DE_TIPO);
export const OPCIONES_DE_ESTADO = conTodos(NOMBRE_DE_ESTADO);

/** Cuánto tardó la resolución, en palabras: «Pendiente» si nadie la ha resuelto. */
export function textoDeTiempo(horas: number | null): string {
  if (horas === null) return 'Pendiente';
  if (horas < 1) return 'Menos de 1 hora';
  if (horas < 24) return `${Math.round(horas)} h`;
  const dias = Math.floor(horas / 24);
  const resto = Math.round(horas - dias * 24);
  return resto ? `${dias} d ${resto} h` : `${dias} d`;
}
