/**
 * Reparte un total en centésimas según los pesos (partes iguales: todos el mismo). El sobrante va a los mayores residuos
 * y, si empatan, por el orden de la lista: 100.00 entre tres da 33.34, 33.33 y 33.33.
 */
export function repartirTotal(total: number, pesos: readonly number[]): number[] {
  const suma = pesos.reduce((a, b) => a + b, 0);
  if (suma <= 0) return pesos.map(() => 0);
  const partes = pesos.map((peso, orden) => ({
    orden,
    base: Math.floor((total * peso) / suma),
    residuo: (total * peso) % suma,
  }));
  const sobrante = total - partes.reduce((a, { base }) => a + base, 0);
  const conUnaMas = new Set(
    [...partes]
      .sort((a, b) => b.residuo - a.residuo || a.orden - b.orden)
      .slice(0, sobrante)
      .map(({ orden }) => orden),
  );
  return partes.map(({ base, orden }) => base + (conUnaMas.has(orden) ? 1 : 0));
}
