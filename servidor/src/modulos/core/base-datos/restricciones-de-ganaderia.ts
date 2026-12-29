import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Lo único que cambia de un registro que se anula (con quién y cuándo se tocó). */
const COLUMNAS_DE_ANULACION = [
  'estado',
  'anulado_en',
  'anulado_por',
  'motivo_de_anulacion',
  'actualizado_en',
  'actualizado_por',
];

/**
 * Ganadería (`diseno-ganaderia.md` §5.20): clasifica **todas** sus tablas, para proteger la trazabilidad del hato
 * (bajas, compras, traslados, cambios de arete) frente a una inyección SQL o un error de programación. Crece en cada
 * paso con las tablas que agrega; las que no restringe van con `null`, clasificadas a propósito.
 *
 * GAN-1: los catálogos, que la aplicación crea, edita y elimina con normalidad. GAN-2: el animal y sus historiales; solo
 * los cambios de identificación (arete y DIIO) se protegen: la aplicación únicamente los agrega. GAN-4: los traslados no
 * se borran y solo cambian las columnas de su anulación; lotes, pertenencias y jornadas se manejan con normalidad. GAN-5: los pesajes (de animal y de lote) se
 * corrigen y se eliminan con auditoría, así que no llevan restricción. GAN-6: los servicios, los diagnósticos y las
 * lactancias se manejan con normalidad; los partos no se borran y solo cambian las columnas de su anulación.
 * GAN-7: las aplicaciones sanitarias solo cambian las
 * columnas de su anulación (se eliminan con auditoría las que no descargaron inventario). GAN-8: los ordeños, sus
 * entregas y los controles lecheros se corrigen y se eliminan con auditoría, así que no llevan restricción. GAN-9a: el
 * historial de cierres solo se agrega (un cierre se mueve con una fila nueva, nunca se edita ni se borra). GAN-9: las
 * compras y las bajas no se borran y solo cambian las columnas de su anulación; las ventas, además, las del documento
 * ligado (se liga, se desliga y las escuchas lo marcan anulado); las líneas de compras y los documentos de respaldo se
 * quitan con auditoría, así que no llevan restricción. GAN-10: los suministros de alimento no se borran y solo cambian
 * las columnas de su anulación; la aplicación sanitaria suma poder fijar `documento_de_inventario_id`. GAN-12: los conteos no se borran y solo cambian
 * las columnas de su alcance (mientras está abierto, GAN-12d), su cierre y su anulación; sus líneas y los animales contados se reemplazan mientras el conteo está
 * abierto (lo vigila el dominio), así que no llevan restricción. GAN-H2: los registros diarios no se borran y solo
 * cambian las columnas de su anulación. GAN-C: los destetes de camada no se borran y solo cambian las columnas de su
 * anulación.
 */
export const RESTRICCIONES_DE_GANADERIA: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'ganaderia.establecimientos': null,
  'ganaderia.fierros': null,
  'ganaderia.razas': null,
  'ganaderia.razas_sembradas': { sin: ['update', 'delete'] },
  'ganaderia.productos_sanitarios': null,
  'ganaderia.potreros': null,
  'ganaderia.instalaciones': null,
  'ganaderia.animales': null,
  'ganaderia.categorias_de_animales': null,
  'ganaderia.ubicaciones': null,
  'ganaderia.propiedades_de_animales': null,
  'ganaderia.fierros_de_animales': null,
  'ganaderia.cambios_de_identificacion': { sin: ['update', 'delete'] },
  'ganaderia.lotes': null,
  'ganaderia.animales_en_lotes': null,
  'ganaderia.movimientos_de_lote': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'ganaderia.traslados': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  'ganaderia.registros_diarios': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'ganaderia.jornadas': null,
  'ganaderia.pesajes': null,
  'ganaderia.pesajes_de_lote': null,
  'ganaderia.servicios': null,
  'ganaderia.diagnosticos': null,
  'ganaderia.partos': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  'ganaderia.destetes_de_camada': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'ganaderia.lactancias': null,
  'ganaderia.aplicaciones': {
    sin: [],
    actualizarSolo: [
      'documento_de_inventario_id',
      'estado',
      'anulado_en',
      'anulado_por',
      'motivo_de_anulacion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'ganaderia.suministros': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  'ganaderia.ordenos': null,
  'ganaderia.entregas_de_leche': null,
  'ganaderia.controles_lecheros': null,
  'ganaderia.cierres': { sin: ['update', 'delete'] },
  'ganaderia.compras': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'ganaderia.lineas_de_compras': null,
  'ganaderia.ventas': {
    sin: ['delete'],
    actualizarSolo: [
      ...COLUMNAS_DE_ANULACION,
      'modulo_del_documento',
      'documento_de_venta_id',
      'factura_del_documento_id',
      'ligada_en',
      'ligada_por',
      'documento_anulado',
      'documento_anulado_en',
    ],
  },
  'ganaderia.bajas': { sin: ['delete'], actualizarSolo: COLUMNAS_DE_ANULACION },
  'ganaderia.documentos_de_respaldo': null,
  'ganaderia.conteos': {
    sin: ['delete'],
    actualizarSolo: ['alcance', 'cerrado_en', ...COLUMNAS_DE_ANULACION],
  },
  'ganaderia.lineas_de_conteo': null,
  'ganaderia.animales_contados': null,
};
