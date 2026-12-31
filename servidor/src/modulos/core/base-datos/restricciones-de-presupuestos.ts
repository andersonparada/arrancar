import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const MARCAS = ['actualizado_en', 'actualizado_por'];

/**
 * Privilegios de Presupuestos: un rubro no se borra (se inactiva), un origen se quita y se vuelve a ligar, y el historial
 * de cambios solo se agrega. Lo aprobado, además, lo protegen disparadores.
 */
export const RESTRICCIONES_DE_PRESUPUESTOS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'presupuestos.rubros': {
    sin: ['delete'],
    actualizarSolo: [
      'nombre',
      'grupo',
      'orden',
      'mide',
      'mueve_dinero',
      'paga_iva',
      'activo',
      'sentido',
      'es_de_planilla',
      ...MARCAS,
    ],
  },
  'presupuestos.origenes_de_rubros': { sin: ['update'] },
  'presupuestos.presupuestos': {
    sin: [],
    actualizarSolo: [
      'nombre',
      'mes_inicial',
      'meses',
      'fuente_del_real',
      'estado',
      'aprobado_por',
      'aprobado_en',
      'es_principal',
      ...MARCAS,
    ],
  },
  'presupuestos.renglones': {
    sin: [],
    actualizarSolo: [
      'rubro_id',
      'mes',
      'descripcion',
      'monto_original',
      'cantidad',
      'costo_unitario',
      'meses_para_pagar',
      ...MARCAS,
    ],
  },
  'presupuestos.cambios': { sin: ['update', 'delete'] },
  'presupuestos.seguimientos_de_lo_previsto': { sin: ['delete'], actualizarSolo: ['vigente', ...MARCAS] },
  'presupuestos.ajustes_de_impuestos': { sin: [], actualizarSolo: ['monto', 'motivo', ...MARCAS] },
};
