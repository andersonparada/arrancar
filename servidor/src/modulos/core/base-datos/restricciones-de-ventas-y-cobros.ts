import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';
import { RESTRICCIONES_DE_FACTURA_ELECTRONICA } from './restricciones-de-factura-electronica.js';
import { RESTRICCIONES_DEL_DINERO_GUARDADO } from './restricciones-del-dinero-guardado.js';

const ANULACION = ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion'];
const SELLO = ['actualizado_en', 'actualizado_por'];
const CIERRE = [...ANULACION, ...SELLO];

const MARCAS_DE_PAPELES = ['hoja_archivada_en', 'hoja_archivada_por', 'constancia_emitida_en'];

/** Ventas y cobros (`diseno-ventas-y-caja.md` §9.0, §24.10 y §25): casi nada se corrige; `null`, sin restricción a propósito. */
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
      ...CIERRE,
    ],
  },
  'cuentas_por_cobrar.ventas': {
    sin: ['delete'],
    actualizarSolo: [
      'entrega',
      'entregada_en',
      'fecha_de_entrega',
      'regimen_iva',
      'regimen_isr',
      'inscrita_al_vender',
      'foto_fiscal',
      'motivo_de_control',
      'motivo_de_control_texto',
      'estado_fiscal',
      'certificacion_id',
      'cargo_id',
      'fecha_de_emision',
      // Solo mientras la venta no tiene factura: un disparador lo impide después (FEL-C5).
      'clase_de_receptor',
      'nit_receptor',
      'nombre_del_receptor',
      'nombre_del_cliente',
      'documento_de_inventario_id',
      'costo_al_registrar',
      'fecha_de_anulacion',
      'autorizacion_de_anulacion_id',
      'destino_de_la_mercaderia',
      'causa_del_destino',
      ...CIERRE,
    ],
  },
  'cuentas_por_cobrar.lineas_de_venta': {
    sin: ['delete'],
    actualizarSolo: ['estado_de_descarga', 'costo_al_registrar', 'documento_de_inventario_id', ...SELLO],
  },
  'cuentas_por_cobrar.lotes_de_linea_de_venta': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.pagos_de_venta': {
    sin: ['delete'],
    actualizarSolo: ['vigente', 'devuelto_con', 'referencia_de_devolucion', 'recibio_la_devolucion', ...SELLO],
  },
  'cuentas_por_cobrar.importaciones_de_ventas': { sin: ['update', 'delete'] },
  ...RESTRICCIONES_DE_FACTURA_ELECTRONICA,
  'cuentas_por_cobrar.condiciones_de_credito': {
    sin: ['delete'],
    actualizarSolo: ['dias_de_credito', 'limite_de_credito', ...SELLO],
  },
  'cuentas_por_cobrar.condiciones_de_cliente': {
    sin: ['delete'],
    actualizarSolo: ['es_trabajador', 'autorizacion_de_descuento_archivo_id', ...SELLO],
  },
  'cuentas_por_cobrar.documentos': {
    sin: ['delete'],
    actualizarSolo: [
      // Solo al sustituir la factura que la SAT rechazó: el cargo toma la numeración de la nueva (FEL-C13).
      'serie',
      'numero',
      'vencimiento',
      'contrasena_del_cliente',
      'fecha_de_contrasena',
      'fecha_probable_de_pago',
      'documento_afectado_id',
      'sustituido_por_id',
      'sustituido_el',
      ...CIERRE,
    ],
  },
  'cuentas_por_cobrar.cobros': {
    sin: ['delete'],
    actualizarSolo: [
      'rechazado_en',
      'rechazado_por',
      'motivo_de_rechazo',
      'fecha_de_rechazo',
      'movimiento_de_rechazo_id',
      'fecha_de_anulacion',
      'devuelto_con',
      'deposito_de_efectivo_id',
      // Solo al registrar el cobro: el disparador conserva lo guardado después.
      'reserva_de_intereses',
      'texto_de_reserva',
      'autorizacion_de_anulacion_id',
      ...CIERRE,
    ],
  },
  'cuentas_por_cobrar.depositos_de_efectivo': {
    sin: ['delete'],
    actualizarSolo: ['fecha_de_anulacion', 'fecha_de_reversa', ...ANULACION, ...SELLO],
  },
  ...RESTRICCIONES_DEL_DINERO_GUARDADO,
  'cuentas_por_cobrar.depositos_de_efectivo_recibos': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.aplicaciones_de_cobros': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.aplicaciones_de_abonos': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.retenciones_aplicadas': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.retenciones_de_venta': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.devoluciones': {
    sin: ['delete'],
    actualizarSolo: ['movimiento_id', ...MARCAS_DE_PAPELES, ...ANULACION, ...SELLO],
  },
  'cuentas_por_cobrar.devoluciones_de_saldo': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.ajustes_de_saldo': { sin: ['delete'], actualizarSolo: [...ANULACION, ...SELLO] },
  'cuentas_por_cobrar.castigos': { sin: ['delete'], actualizarSolo: ['archivo_id', ...ANULACION, ...SELLO] },
  'cuentas_por_cobrar.recuperaciones': { sin: ['delete'], actualizarSolo: [...ANULACION, ...SELLO] },
  'cuentas_por_cobrar.regularizaciones': {
    sin: ['delete'],
    actualizarSolo: ['fecha_de_anulacion', ...ANULACION, ...SELLO],
  },
  'cuentas_por_cobrar.regularizacion_ventas': { sin: ['delete'], actualizarSolo: ['vigente', ...SELLO] },
  'cuentas_por_cobrar.sustituciones_anuladas': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.cruces_de_saldo': { sin: ['delete'], actualizarSolo: [...ANULACION, ...SELLO] },
  // Libro de ventas (§24.10-S3): el esquema completo; solo las dos tablas nuevas restringen algo.
  'libro_de_ventas.liquidaciones_de_documento': { sin: ['update', 'delete'] },
  'libro_de_ventas.bajas_sin_cartera': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  'libro_de_ventas.conceptos_de_ingreso': null,
  'libro_de_ventas.constancias_recibidas': null,
  'libro_de_ventas.datos_fiscales_de_cliente': null,
  'libro_de_ventas.documentos': null,
  'libro_de_ventas.dte_emitidos': null,
  'libro_de_ventas.emisiones_del_libro': null,
  'libro_de_ventas.foliacion_del_libro': null,
  'libro_de_ventas.lineas_de_documento': null,
  'libro_de_ventas.lotes_de_dte': null,
  'libro_de_ventas.pagos_de_isr_mensual': null,
  // Nadie cambia después el cliente, el documento, la regla, la base ni la fecha de la que sale el mes (LV-9).
  'libro_de_ventas.retenciones_recibidas': {
    sin: [],
    actualizarSolo: [
      'monto',
      'monto_propuesto',
      'monto_antes_de_notas',
      'motivo_del_ajuste',
      'constancia_id',
      'periodo_de_aplicacion',
      'descontada_en',
      'cobro_id',
      'baja_sin_cartera_id',
      ...CIERRE,
    ],
  },
};
