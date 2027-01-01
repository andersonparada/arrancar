/** Las clases de documento del kardex, como las manda el servidor. */
export type ClaseDeDocumento =
  | 'saldo_inicial'
  | 'entrada_manual'
  | 'salida_por_consumo'
  | 'recepcion_de_compra'
  | 'devolucion_a_proveedor'
  | 'rebaja_de_costo'
  | 'salida_de_traslado'
  | 'entrada_de_traslado'
  | 'salida_especial'
  | 'ajuste'
  | 'costo_adicional'
  | 'salida_por_venta'
  | 'devolucion_de_venta'
  | 'salida_a_produccion'
  | 'entrada_de_produccion'
  | 'correccion_de_produccion'
  | 'devolucion_de_obra'
  | 'entrada_por_facturar'
  | 'devolucion_por_facturar';

/**
 * Las clases que no se anulan desde Inventarios: el saldo inicial se corrige en su pantalla, el documento de un ajuste se anula anulando el ajuste, y los de una
 * venta o una producción solo por la orden del módulo que los creó.
 */
export type ClaseSinAnulacionPropia =
  | 'saldo_inicial'
  | 'ajuste'
  | 'salida_por_venta'
  | 'devolucion_de_venta'
  | 'salida_a_produccion'
  | 'entrada_de_produccion'
  | 'correccion_de_produccion';

const CLASES_DE_OTRO_ORIGEN: readonly ClaseDeDocumento[] = [
  'saldo_inicial',
  'ajuste',
  'salida_por_venta',
  'devolucion_de_venta',
  'salida_a_produccion',
  'entrada_de_produccion',
  'correccion_de_produccion',
];

export const esDeOtroOrigen = (clase: ClaseDeDocumento): clase is ClaseSinAnulacionPropia =>
  CLASES_DE_OTRO_ORIGEN.includes(clase);
