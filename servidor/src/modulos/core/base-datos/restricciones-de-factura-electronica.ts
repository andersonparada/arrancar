import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const SELLO = ['actualizado_en', 'actualizado_por'];

/** Las certificaciones no se borran y el ajuste de fin de mes solo se agrega. */
export const RESTRICCIONES_DE_FACTURA_ELECTRONICA: Readonly<Record<string, RestriccionDePrivilegios>> = {
  'cuentas_por_cobrar.cierres_sin_factura': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.ajustes_sin_factura': { sin: ['update', 'delete'] },
  // Lo autorizado no se cambia: solo en qué va.
  'cuentas_por_cobrar.tramites_fel': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'por_que_falta',
      'certificacion_id',
      'fiscal_hecho_en',
      'dinero_hecho_en',
      'mercaderia_hecha_en',
      ...SELLO,
    ],
  },
  // Lo pedido no se cambia: solo en qué va.
  'cuentas_por_cobrar.notas_rechazadas_por_la_sat': {
    sin: ['delete'],
    actualizarSolo: [
      'sin_rebajar_en',
      'decision',
      'motivo',
      'decidida_por',
      'decidida_en',
      'autorizador_id',
      'nueva_solicitud_id',
      'nueva_certificacion_id',
      'error_de_la_nueva',
      'avisos',
      ...SELLO,
    ],
  },
  'cuentas_por_cobrar.notas_de_venta': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'rechazo', 'certificacion_id', 'documento_id', 'saldo_heredado', ...SELLO],
  },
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
      'descartada_en',
      ...SELLO,
    ],
  },
};
