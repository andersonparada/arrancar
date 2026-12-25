/**
 * A dónde se fue el dinero guardado (CXC-DG-C): al banco sin el módulo Bancos, a un gasto, al dueño, a pagar Planilla o
 * a otra cosa. El destino `planilla` solo lo crea la orden de Planilla.
 */
export const DESTINOS_DE_SALIDA = ['banco', 'gasto', 'dueno', 'planilla', 'otro'] as const;
export type DestinoDeSalida = (typeof DESTINOS_DE_SALIDA)[number];

export const TIPOS_DE_COMPROBANTE_DE_SALIDA = ['recibo', 'otro', 'ninguno'] as const;
export type TipoDeComprobanteDeSalida = (typeof TIPOS_DE_COMPROBANTE_DE_SALIDA)[number];

export type EstadoDeSalida = 'vigente' | 'anulado';
