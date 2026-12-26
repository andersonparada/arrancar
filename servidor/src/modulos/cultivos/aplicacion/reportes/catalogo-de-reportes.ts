import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import {
  conciliacionDeInsumos,
  jornales,
  jornalesSinIgss,
  perdidas,
  registroDeAplicaciones,
} from './reportes-de-campo.js';
import { cultivosEnProceso, hojaDeCosto, movimientoDeActivos } from './reportes-de-costos.js';
import { deterioroPorDestino } from './reporte-de-deterioro.js';
import { rendimientos } from './reporte-de-rendimientos.js';
import { rentabilidad } from './reporte-de-rentabilidad.js';
import { balanceDeProduccion, recibidoTrasElCierre, salidasSinDocumento } from './reportes-de-lotes.js';

/** Los reportes de §13 que se pueden pedir por su clave (`/cultivos/reportes/<clave>`). */
export const CATALOGO_DE_REPORTES: readonly DefinicionDeReporte[] = [
  hojaDeCosto,
  movimientoDeActivos,
  cultivosEnProceso,
  deterioroPorDestino,
  conciliacionDeInsumos,
  jornales,
  jornalesSinIgss,
  perdidas,
  rentabilidad,
  rendimientos,
  registroDeAplicaciones,
  balanceDeProduccion,
  salidasSinDocumento,
  recibidoTrasElCierre,
];
