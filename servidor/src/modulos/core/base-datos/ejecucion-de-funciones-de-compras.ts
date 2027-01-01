/** Funciones de Órdenes de compra que llama el servidor (ver `ejecucion-de-funciones.ts`). */
export const DE_LA_APLICACION_DE_COMPRAS: readonly string[] = [
  // Sí o no, de la empresa de la transacción: la ve quien no alcanza todas las localidades.
  'compras.la_empresa_usa_localidades()',
  // Impedimento para desactivar: cuenta entre las empresas de la cuenta y devuelve solo un número.
  'compras.ordenes_abiertas_de_la_cuenta(uuid)',
  // Igual, para no apagar Inventarios con órdenes para bodega abiertas.
  'compras.ordenes_para_bodega_de_la_cuenta(uuid)',
  // Cantidades devueltas antes de la factura de las órdenes de la empresa de la transacción, de todas las bodegas.
  'compras.devuelto_de_las_ordenes(uuid[])',
  // ORD-C4, todas de la empresa de la transacción: sumas ligadas por línea del Libro, soltar al anular la factura
  // (solo dice cuántas), contar para no eliminar, lo recibido directo y las cifras del cotejo por línea.
  'compras.ligado_de_lineas_de_compra(uuid[])',
  'compras.soltar_ligas_del_documento(uuid,text)',
  'compras.ligas_del_documento(uuid)',
  'compras.partes_vigentes_de_la_liga(uuid)',
  'compras.recibido_directo_de_las_ordenes(uuid[])',
  // Lo mismo, de las líneas del Libro que se van a ligar a una orden: solo cantidades.
  'compras.recibido_directo_por_ligar(uuid,uuid[])',
  'compras.cifras_para_cotejar(uuid[])',
  // ORD-C6: cantidades y montos por línea pedida de la empresa de la transacción, para Presupuestos.
  'compras.pedido_para_presupuesto()',
];
