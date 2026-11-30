import type { AlcanceDeRegistros } from '../../../core/base-datos/alcance.js';

/**
 * Dónde se guardan las asignaciones de las cajas (quién ve y usa cada caja). Vive aparte de las tablas para que
 * `cajas.tablas.ts` y `accesos-a-cajas.tablas.ts` no se importen entre sí y para que las tablas que apuntan a una caja
 * (turnos, ventas, pagos…) construyan sus políticas con el mismo descriptor.
 */
export const ALCANCE_DE_CAJAS: AlcanceDeRegistros = {
  recurso: 'cuentas-por-cobrar.cajas',
  tablaDeAccesos: 'cuentas_por_cobrar.accesos_a_cajas',
  tablaDelRegistro: 'cuentas_por_cobrar.cajas',
  columna: 'caja_id',
};
