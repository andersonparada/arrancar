import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * Inventarios: clasifica **todas** sus tablas; las que no restringe van con `null`, a propósito. Toda tabla nueva del
 * módulo se agrega aquí. Los archivos que respaldaron un faltante aprobado solo se agregan (INV-SF).
 */
export const RESTRICCIONES_DE_INVENTARIOS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'inventarios.archivos_desligados': { sin: ['update', 'delete'] },
  'inventarios.accesos_a_bodegas': null,
  'inventarios.ajustes': null,
  'inventarios.articulos': null,
  'inventarios.articulos_del_margen': { sin: ['update', 'delete'] },
  // La constancia de cómo se separó la merma: al volver a calcular solo bajan sus cifras.
  'inventarios.calculos_de_merma': {
    sin: ['delete'],
    actualizarSolo: ['vendido', 'tope', 'sin_merma_por', 'actualizado_en', 'actualizado_por'],
  },
  'inventarios.autorizaciones_del_libro': null,
  'inventarios.bodegas': null,
  'inventarios.capas': null,
  'inventarios.categorias': null,
  'inventarios.cierres': null,
  // Las bajas y las ligas de «Me llegó» no se borran: solo cambian de vigencia al deshacerlas.
  'inventarios.cierres_de_entradas_por_facturar': {
    sin: ['delete'],
    actualizarSolo: [
      'vigente',
      'deshecho_en',
      'deshecho_por',
      'motivo_de_deshacer',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'inventarios.consumos_de_capas': null,
  'inventarios.conteos': null,
  'inventarios.conversiones': null,
  'inventarios.descartes_de_lineas': null,
  'inventarios.deterioros': null,
  // «Me llegó»: la estimación, lo anotado sin precio y las fotos reemplazadas solo se agregan.
  'inventarios.entradas_por_facturar': { sin: ['update', 'delete'] },
  'inventarios.fotos_reemplazadas_de_vales': { sin: ['update', 'delete'] },
  'inventarios.renglones_sin_precio': { sin: ['update', 'delete'] },
  'inventarios.documentos': null,
  'inventarios.existencias': null,
  'inventarios.existencias_al_cierre': null,
  'inventarios.facturas_de_entradas': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  'inventarios.lineas_de_ajuste': null,
  'inventarios.lineas_de_conteo': null,
  'inventarios.lotes': null,
  // Un porcentaje de merma no se edita ni se borra: solo se anula (INV-MERMA).
  'inventarios.margenes_de_merma': {
    sin: ['delete'],
    actualizarSolo: ['anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  'inventarios.metodos_de_costeo': null,
  'inventarios.movimientos': null,
  'inventarios.recalculos': null,
  'inventarios.renglones_de_facturas_de_entradas': {
    sin: ['delete'],
    actualizarSolo: ['vigente', 'actualizado_en', 'actualizado_por'],
  },
  'inventarios.repartos_de_costo': null,
  'inventarios.repartos_por_salida': null,
  // Un resto descartado no se borra ni cambia: solo se devuelve (INV-5f).
  'inventarios.restos_descartados': {
    sin: ['delete'],
    actualizarSolo: [
      'vigente',
      'devuelto_en',
      'devuelto_por',
      'fecha_de_devolucion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'inventarios.saldos_de_articulos': null,
  'inventarios.unidades': null,
};
