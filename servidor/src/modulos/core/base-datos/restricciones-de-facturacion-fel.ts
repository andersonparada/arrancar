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
};
