/**
 * Quienes tocaron el dinero de un descuento: quien lo registró, quien lo pagó (o lo asignó al retiro) y quien entregó el
 * efectivo (§37.23, punto 9).
 */
export interface QuienesTocaronElDescuento {
  registradoPor: string | null;
  pagadoPor: string | null;
  entregadoPor?: string | null | undefined;
}

/** La única regla de quién queda en conflicto al condonar, anular por error o abonar en efectivo. */
export const participoEnElDescuento = (descuento: QuienesTocaronElDescuento, usuarioId: string): boolean =>
  [descuento.registradoPor, descuento.pagadoPor, descuento.entregadoPor].includes(usuarioId);
