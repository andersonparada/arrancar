/** Reparte `total` en proporción a los pesos; el resto de centavos va a los mayores residuos (el primero gana el empate). */
export function repartirEnProporcion(total: number, pesos: readonly number[]): number[] {
  const suma = pesos.reduce((acumulado, peso) => acumulado + BigInt(peso), 0n);
  if (suma === 0n) return pesos.map(() => 0);
  const bruto = pesos.map((peso) => BigInt(total) * BigInt(peso));
  const partes = bruto.map((valor) => valor / suma);
  const faltante = total - Number(partes.reduce((acumulado, parte) => acumulado + parte, 0n));
  const porResiduo = bruto
    .map((valor, indice) => ({ indice, residuo: valor % suma }))
    .sort((a, b) => (a.residuo === b.residuo ? a.indice - b.indice : a.residuo > b.residuo ? -1 : 1));
  const repartidas = partes.map(Number);
  for (const { indice } of porResiduo.slice(0, faltante)) repartidas[indice] = (repartidas[indice] ?? 0) + 1;
  return repartidas;
}

/** Reparte por peso sin pasar de cada tope; lo que sobra de un renglón topado pasa a los que aún tienen lugar. */
export function asignarConTope(
  total: number,
  pesos: readonly number[],
  topes: readonly number[],
): { partes: number[]; sobrante: number } {
  const partes = pesos.map(() => 0);
  let porAsignar = total;
  let libres = pesos.flatMap((peso, indice) => (peso > 0 ? [indice] : []));
  while (porAsignar > 0 && libres.length > 0) {
    const reparto = repartirEnProporcion(
      porAsignar,
      libres.map((indice) => pesos[indice] ?? 0),
    );
    let usado = 0;
    libres.forEach((indice, orden) => {
      const parte = Math.min(reparto[orden] ?? 0, (topes[indice] ?? 0) - (partes[indice] ?? 0));
      partes[indice] = (partes[indice] ?? 0) + parte;
      usado += parte;
    });
    if (usado === 0) break;
    porAsignar -= usado;
    libres = libres.filter((indice) => (partes[indice] ?? 0) < (topes[indice] ?? 0));
  }
  return { partes, sobrante: porAsignar };
}
