import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Los permisos propios de la tarjeta de crédito en Bancos (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §7).
 * Registrar, corregir y eliminar cortes usa `bancos.conciliaciones.conciliar`; verlos, `bancos.conciliaciones.ver`.
 */
export const permisosDeTarjetas: readonly DefinicionPermiso[] = [
  { clave: 'bancos.consumos-por-documentar.ver', descripcion: 'Ver el reporte de consumos de tarjeta por documentar' },
  {
    clave: 'bancos.consumos-por-documentar.exportar',
    descripcion: 'Exportar a Excel el reporte de consumos de tarjeta por documentar',
  },
];
