/** Una parcela del árbol, con lo que las lecturas de contratos necesitan de ella. */
export interface ParcelaDeLaRama {
  parcelaId: string;
  madreId: string | null;
  activa: boolean;
  superficieUtilM2: string | null;
}

/** Las divisiones, de cualquier nivel, bajo las parcelas dadas; cada una una sola vez y en el orden del árbol. */
export function divisionesDe<Nodo extends ParcelaDeLaRama>(
  parcelaIds: readonly string[],
  arbol: readonly Nodo[],
): Array<Nodo & { madreId: string; madreSuperficieUtilM2: string | null }> {
  const porId = new Map(arbol.map((nodo) => [nodo.parcelaId, nodo]));
  const debajo = new Set(parcelaIds);
  for (let antes = -1; antes !== debajo.size;) {
    antes = debajo.size;
    for (const nodo of arbol) if (nodo.madreId !== null && debajo.has(nodo.madreId)) debajo.add(nodo.parcelaId);
  }
  return arbol.flatMap((nodo) => {
    const { madreId } = nodo;
    if (madreId === null || !debajo.has(madreId)) return [];
    return [{ ...nodo, madreId, madreSuperficieUtilM2: porId.get(madreId)?.superficieUtilM2 ?? null }];
  });
}
