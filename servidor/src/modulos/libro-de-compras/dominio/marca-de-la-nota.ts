/** El concepto y la marca de una línea de la factura que corrige una nota de crédito. */
export interface MarcaDeLineaDeFactura {
  conceptoId: string;
  esActivoFijo: boolean;
}

/**
 * La nota de crédito propone la marca de activo fijo de su factura (CT-ORI-g): la de las líneas de su mismo concepto y,
 * si la factura no lo tiene, la de todas. Solo cuando todas la llevan; en lo demás, `null` (rige la del concepto).
 */
export function marcaQueProponeLaFactura(lineas: readonly MarcaDeLineaDeFactura[], conceptoId: string): true | null {
  const delConcepto = lineas.filter((linea) => linea.conceptoId === conceptoId);
  const miradas = delConcepto.length > 0 ? delConcepto : lineas;
  return miradas.length > 0 && miradas.every((linea) => linea.esActivoFijo) ? true : null;
}
