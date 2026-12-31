import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * Factura electrónica: nada se borra salvo las credenciales de una conexión que se cierra, y de cada tabla solo cambia
 * lo que la aplicación escribe.
 */
export const RESTRICCIONES_DE_FACTURACION_FEL: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'facturacion_fel.datos_del_emisor': {
    sin: ['delete'],
    actualizarSolo: ['es_de_practica', 'correo_de_copia', 'actualizado_en', 'actualizado_por'],
  },
  'facturacion_fel.resoluciones_fiscales': {
    sin: ['delete'],
    actualizarSolo: ['vigente_hasta', 'actualizado_en', 'actualizado_por'],
  },
  'facturacion_fel.conexiones': {
    sin: ['delete'],
    actualizarSolo: [
      'nombre',
      'estado',
      'nit_del_emisor',
      'detenida_en',
      'motivo_de_detencion',
      'probada_en',
      'resultado_de_la_prueba',
      'fecha_del_contrato',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'facturacion_fel.credenciales': {
    sin: [],
    actualizarSolo: ['cifrado', 'iv', 'version_de_clave', 'actualizado_en', 'actualizado_por'],
  },
  'facturacion_fel.solicitudes': {
    sin: ['delete'],
    actualizarSolo: [
      'conexion_id',
      'estado',
      'motivo_de_revision',
      'campos_con_diferencias',
      'intentos',
      'proximo_intento_en',
      'toma_id',
      'tomada_hasta',
      'enviada_en',
      'reenvio_autorizado_por',
      'autoaprobada',
      'entregada_al_dueno_en',
      'error_de_entrega',
      'codigo_de_error_de_entrega',
      'mes_declarado_motivo',
      'mes_declarado_por',
      'atendida_en',
      'codigo_de_rechazo',
      'motivo_de_rechazo',
      'autorizacion',
      'serie',
      'numero',
      'certificado_en',
      'anulado_en',
      'nit_del_certificador',
      'nombre_del_certificador',
      'xml_archivo_id',
      'pdf_archivo_id',
      'captura',
      'aceptacion',
      'aceptacion_en',
      'motivo_de_la_sat',
      'sustituida_en',
      'rechazo_resuelto',
      'sustituta_externa',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  // Solo crecen. Los bytes de una respuesta ya archivada los libera una función.
  'facturacion_fel.contenidos_de_solicitud': { sin: ['update', 'delete'] },
  'facturacion_fel.respuestas': { sin: ['update', 'delete'] },
  'facturacion_fel.intentos': { sin: ['update', 'delete'] },
};
