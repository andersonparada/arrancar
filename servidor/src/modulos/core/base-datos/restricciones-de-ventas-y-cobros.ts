import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const ANULACION = ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion'];
const SELLO = ['actualizado_en', 'actualizado_por'];

/**
 * Ventas y cobros (`diseno-ventas-y-caja.md` §9.0, §24.10 y §25): lo que se registra no se borra y casi nada se
 * corrige; las tablas sin restricción (`null`) están clasificadas a propósito. `cajas` no se restringe por columnas:
 * la protegen `core.proteger_columnas` y un disparador (§24.10-S4).
 */
export const RESTRICCIONES_DE_VENTAS_Y_COBROS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'cuentas_por_cobrar.cajas': null,
  'cuentas_por_cobrar.accesos_a_cajas': null,
  'cuentas_por_cobrar.medios_de_pago': null,
  'cuentas_por_cobrar.conceptos_de_caja': null,
  'cuentas_por_cobrar.formas_de_venta': null,
  'cuentas_por_cobrar.formas_por_caja': null,
  'cuentas_por_cobrar.formas_por_usuario': null,
  'cuentas_por_cobrar.productos': null,
  'cuentas_por_cobrar.componentes_de_combo': null,
  'cuentas_por_cobrar.menus_del_dia': null,
  'cuentas_por_cobrar.renglones_de_menu': null,
  'cuentas_por_cobrar.funciones_de_empresa': {
    sin: ['insert', 'delete'],
    actualizarSolo: ['caja', 'credito', 'cartera', 'control_de_existencias', ...SELLO],
  },
  'cuentas_por_cobrar.inventarios_periodicos': { sin: ['delete'], actualizarSolo: [...ANULACION, ...SELLO] },
  'cuentas_por_cobrar.numeraciones_de_control': {
    sin: [],
    actualizarSolo: ['nombre', 'activa', 'prefijo', 'caja_id', ...SELLO],
  },
  'cuentas_por_cobrar.turnos': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'cerrado_en', 'foto_de_cierre', ...SELLO],
  },
  'cuentas_por_cobrar.arqueos': { sin: ['delete'], actualizarSolo: [...ANULACION, ...SELLO] },
  'cuentas_por_cobrar.autorizaciones_de_caja': { sin: ['delete'], actualizarSolo: ['usada_en', ...SELLO] },
  'cuentas_por_cobrar.movimientos_de_caja': {
    sin: ['delete'],
    actualizarSolo: [
      'confirmacion',
      'confirmado_por',
      'confirmado_en',
      'movimiento_de_banco_id',
      'movimiento_relacionado_id',
      ...ANULACION,
      ...SELLO,
    ],
  },
  'cuentas_por_cobrar.ventas': {
    sin: ['delete'],
    actualizarSolo: [
      'entrega',
      'entregada_en',
      'motivo_de_control',
      'motivo_de_control_texto',
      'estado_fiscal',
      'certificacion_id',
      'cargo_id',
      'documento_de_inventario_id',
      'costo_al_registrar',
      'fecha_de_anulacion',
      'autorizacion_de_anulacion_id',
      ...ANULACION,
      ...SELLO,
    ],
  },
  'cuentas_por_cobrar.lineas_de_venta': {
    sin: ['delete'],
    actualizarSolo: ['estado_de_descarga', 'costo_al_registrar', ...SELLO],
  },
  'cuentas_por_cobrar.pagos_de_venta': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.importaciones_de_ventas': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.certificaciones_fel': {
    sin: ['delete'],
    actualizarSolo: [
      'tipo_dte',
      'autorizacion',
      'serie',
      'numero',
      'fecha_de_emision',
      'emitido_en',
      'certificado_en',
      'codigo_de_establecimiento',
      'nit_del_certificador',
      'nombre_del_certificador',
      'pdf_archivo_id',
      'documento_de_libro_id',
      'verificacion',
      'campos_con_diferencias',
      'verificado_por',
      'verificado_en',
      'escrita_por',
      'estado_sat',
      'anulado_en_la_sat_en',
      'motivo_de_anulacion_sat',
      'medio_de_anulacion',
      'anulacion_registrada_por',
      'anulacion_registrada_en',
      'anulacion_archivo_id',
      ...SELLO,
    ],
  },
};
