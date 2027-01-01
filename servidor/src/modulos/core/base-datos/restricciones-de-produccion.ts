import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * Producción (`PRODUCCION.md` §17): clasifica todas sus tablas. Las de recetas admiten `delete` (lo publicado lo
 * protege un disparador). Un lote no se borra: solo se anula; lo que consumió, lo que dio y sus pérdidas no se cambian. Lo
 * preparado al vender solo deja de estar vigente. Una puesta al día
 * no se borra: se deshace.
 */
export const RESTRICCIONES_DE_PRODUCCION: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'produccion.recetas': null,
  'produccion.versiones': null,
  'produccion.renglones': null,
  'produccion.articulos_de_renglon': null,
  'produccion.productos_de_version': null,
  'produccion.ordenes': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'fecha_de_anulacion',
      'anulado_en',
      'anulado_por',
      'motivo_de_anulacion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'produccion.consumos_de_orden': { sin: ['update', 'delete'] },
  'produccion.productos_de_orden': { sin: ['update', 'delete'] },
  'produccion.perdidas_de_orden': { sin: ['update', 'delete'] },
  'produccion.preparaciones': { sin: ['delete'], actualizarSolo: ['vigente', 'actualizado_en', 'actualizado_por'] },
  'produccion.renglones_de_preparacion': { sin: ['update', 'delete'] },
  // Las diferencias solo las anota su función; la aplicación las marca al ponerlas al día o las libera al deshacer.
  'produccion.diferencias_de_costo': {
    sin: ['insert', 'delete'],
    actualizarSolo: ['actualizacion_id', 'actualizado_en', 'actualizado_por'],
  },
  'produccion.correcciones_de_peso': {
    sin: ['delete'],
    actualizarSolo: [
      ...['estado', 'boleta_archivo_id', 'boleta_era_obligatoria', 'fecha_de_aplicacion', 'documento_de_inventario_id'],
      ...['resuelta_por', 'resuelta_en', 'motivo_de_resolucion', 'aprobada_por_el_dueno', 'autoaprobada', 'avisos'],
      ...['confirmaciones', 'fecha_de_anulacion', 'anulado_en', 'anulado_por', 'motivo_de_anulacion'],
      ...['actualizado_en', 'actualizado_por'],
    ],
  },
  'produccion.productos_de_correccion': {
    sin: ['delete'],
    actualizarSolo: [
      ...['valor_de_reparto_anterior', 'valor_de_reparto_nuevo', 'costo_anterior', 'costo_nuevo'],
      ...['costo_de_la_cantidad', 'movimiento_id', 'actualizado_en', 'actualizado_por'],
    ],
  },
  'produccion.actualizaciones_de_costo': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
};
