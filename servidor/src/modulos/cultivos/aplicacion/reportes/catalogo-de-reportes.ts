import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import {
  conciliacionDeInsumos,
  jornales,
  jornalesSinIgss,
  perdidas,
  registroDeAplicaciones,
  rendimientos,
} from './reportes-de-campo.js';
import { cultivosEnProceso, hojaDeCosto, movimientoDeActivos, rentabilidad } from './reportes-de-costos.js';
import { balanceDeProduccion, recibidoTrasElCierre, salidasSinDocumento } from './reportes-de-lotes.js';

/** Los reportes de §13 que se pueden pedir por su clave (`/cultivos/reportes/<clave>`). */
export const CATALOGO_DE_REPORTES: readonly DefinicionDeReporte[] = [
  hojaDeCosto,
  movimientoDeActivos,
  cultivosEnProceso,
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
