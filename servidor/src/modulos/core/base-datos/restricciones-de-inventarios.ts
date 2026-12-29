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
  'inventarios.autorizaciones_del_libro': null,
  'inventarios.bodegas': null,
  'inventarios.capas': null,
  'inventarios.categorias': null,
  'inventarios.cierres': null,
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
  'inventarios.lineas_de_ajuste': null,
  'inventarios.lineas_de_conteo': null,
  'inventarios.lotes': null,
  'inventarios.metodos_de_costeo': null,
  'inventarios.movimientos': null,
  'inventarios.recalculos': null,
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
