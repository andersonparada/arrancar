const FACTURA_DE_OTRA_VENTA = 'Esa factura ya está registrada en otra venta de esta empresa.';

/**
 * Los únicos de las ventas. Los de la liga de una venta de ganado saltan con dos ligas a la vez o si la otra venta es de
 * una finca que no se ve.
 */
export const UNICOS_DE_VENTAS: Readonly<Record<string, string>> = {
  certificaciones_fel_autorizacion_unica: FACTURA_DE_OTRA_VENTA,
  certificaciones_fel_identidad_unica: FACTURA_DE_OTRA_VENTA,
  ventas_documento_unico: 'Ese documento ya respalda otra venta de ganado.',
  ventas_factura_unica: 'Esa factura ya respalda otra venta de ganado.',
};
