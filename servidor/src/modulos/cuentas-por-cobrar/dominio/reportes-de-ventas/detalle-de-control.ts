import type { ClaseDeVentaLeida } from './filas-leidas.js';

/** Sin `reportes-de-ventas.ver-control` las ventas de control suman en los totales y no se listan (§15.5). */
export const listables = <T extends { clase: ClaseDeVentaLeida }>(filas: readonly T[], verControl: boolean): T[] =>
  filas.filter((fila) => verControl || fila.clase !== 'control');

export const notasDeControl = (verControl: boolean): string[] =>
  verControl ? [] : ['El detalle no lista las ventas de control; los totales sí las suman.'];
