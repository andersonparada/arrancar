import type { ConceptoDeGasto } from '../../servicios/conceptos-de-gasto.api';
import type { LineaEnEdicion } from './lineas-del-documento';

/** El concepto y la marca de una línea de la factura que corrige la nota. */
export interface MarcaDeLineaDeFactura {
  conceptoId: string;
  esActivoFijo: boolean;
}

/**
 * La misma regla del servidor (CT-ORI-g): la marca de las líneas de la factura con el mismo concepto y, si no lo tiene,
 * la de todas. Solo cuando todas la llevan; en lo demás rige la del concepto.
 */
export function laFacturaPropone(factura: readonly MarcaDeLineaDeFactura[], conceptoId: string): boolean {
  const delConcepto = factura.filter((linea) => linea.conceptoId === conceptoId);
  const miradas = delConcepto.length > 0 ? delConcepto : factura;
  return miradas.length > 0 && miradas.every((linea) => linea.esActivoFijo);
}

/**
 * Pone en las líneas de una nota de crédito la marca de su factura; las que el usuario ya tocó no se cambian. Con una
 * factura que no la propone (o ninguna) vuelven a la del concepto.
 */
export function proponerMarcaDeLaNota(
  lineas: LineaEnEdicion[],
  factura: readonly MarcaDeLineaDeFactura[],
  conceptos: readonly ConceptoDeGasto[],
): void {
  for (const linea of lineas) {
    const concepto = conceptos.find(({ id }) => id === linea.conceptoId);
    if (!concepto || linea.marcaTocada) continue;
    const propuesta = laFacturaPropone(factura, concepto.id);
    linea.esActivoFijo = propuesta || concepto.esActivoFijo;
    // Una línea tiene un solo destino: la marca tomada de la factura quita la de inventario.
    linea.esInventario = !propuesta && concepto.esInventario;
    if (linea.esActivoFijo) linea.esCombustible = false;
  }
}
