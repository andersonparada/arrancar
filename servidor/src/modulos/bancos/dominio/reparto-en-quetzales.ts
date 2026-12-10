/**
 * Reparte `total` (centavos) entre las partes en proporción a su tamaño, por el método del mayor residuo: cada parte
 * recibe su porción entera y los centavos que sobran van a las de mayor residuo (a igualdad, la primera), así la suma
 * cuadra siempre con `total`. Sirve para repartir el equivalente en quetzales de un movimiento entre las líneas de su
 * desglose (diseño de Multimoneda §6.3).
 */
export function repartirPorMayorResiduo(partes: readonly number[], total: number): number[] {
  const suma = partes.reduce((acumulado, parte) => acumulado + BigInt(parte), 0n);
  if (suma <= 0n) throw new RangeError('Las partes deben sumar más que cero.');
  const porciones = partes.map((parte) => (BigInt(parte) * BigInt(total)) / suma);
  const residuos = partes.map((parte, i) => ({ i, residuo: (BigInt(parte) * BigInt(total)) % suma }));
  let faltan = BigInt(total) - porciones.reduce((acumulado, porcion) => acumulado + porcion, 0n);
  for (const { i } of residuos.sort((a, b) => (a.residuo === b.residuo ? a.i - b.i : a.residuo > b.residuo ? -1 : 1))) {
    if (faltan <= 0n) break;
    porciones[i]! += 1n;
    faltan -= 1n;
  }
  return porciones.map(Number);
}
