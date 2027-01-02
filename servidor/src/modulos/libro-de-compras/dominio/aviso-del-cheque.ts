/** Lo que se sabe del movimiento elegido para pagar una compra y del proveedor de esa compra. */
export interface ChequePorRevisar {
  tipo: string;
  beneficiario: string | null;
  proveedor: string;
  /** Con el criterio de Bancos: sin mayúsculas, tildes, espacios ni «S.A.». */
  delMismoNombre: boolean;
}

/**
 * Lo que se dice al elegir un cheque que no está a nombre del proveedor; avisa y deja guardar (VISTA-96-C). Solo de
 * cheques; `null` si no hay nada que decir.
 */
export function avisoDelCheque({ tipo, beneficiario, proveedor, delMismoNombre }: ChequePorRevisar): string | null {
  if (tipo !== 'cheque' || delMismoNombre) return null;
  if (!beneficiario?.trim()) {
    return 'Este cheque no tiene beneficiario anotado. Revise que sea el de esta compra; si lo es, puede guardar.';
  }
  // «…, S.A.» ya trae su punto.
  const punto = proveedor.endsWith('.') ? '' : '.';
  return `El cheque está a nombre de ${beneficiario}, no de ${proveedor}${punto} Revise que sea el correcto; si lo es, puede guardar.`;
}
