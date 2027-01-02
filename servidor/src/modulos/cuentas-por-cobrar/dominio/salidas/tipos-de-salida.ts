/**
 * A dónde se fue el dinero guardado (CXC-DG-C): al banco sin el módulo Bancos, a un gasto, al dueño, a pagar Planilla,
 * a pagar a un proveedor (CXC-DG-G) o a otra cosa. Los destinos `planilla`, `proveedor` y `compra` solo los crea la orden
 * del módulo que paga (`compra` es el Libro de compras, LC-DP-9).
 */
export const DESTINOS_DE_SALIDA = ['banco', 'gasto', 'dueno', 'planilla', 'proveedor', 'compra', 'otro'] as const;
export type DestinoDeSalida = (typeof DESTINOS_DE_SALIDA)[number];

export const TIPOS_DE_COMPROBANTE_DE_SALIDA = ['recibo', 'otro', 'ninguno'] as const;
export type TipoDeComprobanteDeSalida = (typeof TIPOS_DE_COMPROBANTE_DE_SALIDA)[number];

export type EstadoDeSalida = 'vigente' | 'anulado';
