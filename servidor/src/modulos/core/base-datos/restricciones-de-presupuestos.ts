import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const MARCAS = ['actualizado_en', 'actualizado_por'];

/** Privilegios de Presupuestos: un rubro no se borra (se inactiva) y un origen se quita y se vuelve a ligar. */
export const RESTRICCIONES_DE_PRESUPUESTOS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'presupuestos.rubros': {
    sin: ['delete'],
    actualizarSolo: ['nombre', 'grupo', 'orden', 'mide', 'mueve_dinero', 'paga_iva', 'activo', ...MARCAS],
  },
  'presupuestos.origenes_de_rubros': { sin: ['update'] },
};
