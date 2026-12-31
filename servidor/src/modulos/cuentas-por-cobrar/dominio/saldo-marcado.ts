/**
 * El saldo de una devolución fuera de plazo (sin nota) conserva su marca: aplicado a otra compra y devuelto, vuelve a
 * favor; como dinero solo sale con su permiso y con otra persona.
 */

/** Si sacar ese monto toca saldo marcado: lo que no la lleva se cuenta primero. */
export function tocaElSaldoMarcado(pedidoCentavos: number, libreCentavos: number, marcadoCentavos: number): boolean {
  return pedidoCentavos > libreCentavos - Math.min(libreCentavos, marcadoCentavos);
}

export interface SobranteRepartido {
  entregadoCentavos: number;
  aFavorCentavos: number;
  /** La parte de lo que queda a favor que conserva la marca. */
  heredadoCentavos: number;
}

/**
 * El sobrante de una devolución: primero se cuenta lo pagado con dinero real (lo cobrado menos lo marcado); lo demás
 * queda a favor aunque se haya pedido entregarlo.
 */
export function repartirElSobrante(
  sobranteCentavos: number,
  destino: 'entregar' | 'a_favor' | null,
  { cobradoCentavos, marcadoCentavos }: { cobradoCentavos: number; marcadoCentavos: number },
): SobranteRepartido {
  if (destino === null) return { entregadoCentavos: 0, aFavorCentavos: 0, heredadoCentavos: 0 };
  const real = Math.max(cobradoCentavos - marcadoCentavos, 0);
  const heredadoCentavos = marcadoCentavos > 0 ? Math.max(sobranteCentavos - real, 0) : 0;
  const entregadoCentavos = destino === 'entregar' ? sobranteCentavos - heredadoCentavos : 0;
  return { entregadoCentavos, aFavorCentavos: sobranteCentavos - entregadoCentavos, heredadoCentavos };
}
