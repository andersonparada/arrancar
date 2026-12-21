/** Reparte `total` entre los pesos; el último se lleva el sobrante del redondeo. */
export function repartirPorPeso(total: bigint, pesos: readonly bigint[]): bigint[] {
  const suma = pesos.reduce((acumulado, peso) => acumulado + peso, 0n);
  if (suma === 0n) return pesos.map((_, indice) => (indice === pesos.length - 1 ? total : 0n));
  let repartido = 0n;
  return pesos.map((peso, indice) => {
    const parte = indice === pesos.length - 1 ? total - repartido : (total * peso) / suma;
    repartido += parte;
    return parte;
  });
}

/**
 * Reparte `total` por peso entre el principal y los coproductos sin que ninguno pase de su tope, que es su valor neto
 * realizable (cantidad × precio de referencia − costos de venta; NIIF Pymes 13.19 y 27.2). Lo que un tope no deja entrar pasa a los que aún tienen
 * lugar, y lo que nadie absorbe se queda en el saldo del ciclo. Una entrada sin tope (`null`: sin precio de referencia) recibe lo que le toca.
 */
export function repartirConTope(
  total: bigint,
  { pesos, topes }: { pesos: readonly bigint[]; topes: ReadonlyArray<bigint | null> },
): { costos: bigint[]; sinAbsorber: bigint } {
  const costos = pesos.map(() => 0n);
  let porAsignar = total;
  let libres = pesos.map((_, indice) => indice);
  while (porAsignar > 0n && libres.length > 0) {
    const parte = repartirPorPeso(
      porAsignar,
      libres.map((indice) => pesos[indice]!),
    );
    let usado = 0n;
    libres.forEach((indice, orden) => {
      const hueco = topes[indice] === null ? parte[orden]! : topes[indice]! - costos[indice]!;
      const tomado = parte[orden]! < hueco ? parte[orden]! : hueco;
      costos[indice] = costos[indice]! + tomado;
      usado += tomado;
    });
    if (usado === 0n) break;
    porAsignar -= usado;
    libres = libres.filter((indice) => topes[indice] === null || costos[indice]! < topes[indice]!);
  }
  return { costos, sinAbsorber: porAsignar };
}
