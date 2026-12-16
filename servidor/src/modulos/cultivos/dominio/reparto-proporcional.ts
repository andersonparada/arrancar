/** Lo que decide quién gana un centavo: el mayor residuo, luego la base mayor y luego la llave (nunca el orden de captura). */
interface Candidato {
  indice: number;
  residuo: bigint;
  peso: number;
  llave: string;
}

const comoCadena = (valor: string, otro: string): number => (valor < otro ? -1 : valor > otro ? 1 : 0);

function porPrioridad(a: Candidato, b: Candidato): number {
  if (a.residuo !== b.residuo) return a.residuo > b.residuo ? -1 : 1;
  if (a.peso !== b.peso) return b.peso - a.peso;
  return comoCadena(a.llave, b.llave) || a.indice - b.indice;
}

/**
 * Reparte `total` en proporción a los pesos; el resto de centavos va a los mayores residuos. El empate lo rompe la base
 * mayor y luego la `llave` de cada parte (sin llaves, el orden de los pesos), así el resultado no depende del orden de captura.
 */
export function repartirEnProporcion(
  total: number,
  pesos: readonly number[],
  llaves: readonly string[] = [],
): number[] {
  const suma = pesos.reduce((acumulado, peso) => acumulado + BigInt(peso), 0n);
  if (suma === 0n) return pesos.map(() => 0);
  const bruto = pesos.map((peso) => BigInt(total) * BigInt(peso));
  const partes = bruto.map((valor) => valor / suma);
  const faltante = total - Number(partes.reduce((acumulado, parte) => acumulado + parte, 0n));
  const candidatos: Candidato[] = bruto.map((valor, indice) => ({
    indice,
    residuo: valor % suma,
    peso: pesos[indice] ?? 0,
    llave: llaves[indice] ?? '',
  }));
  const repartidas = partes.map(Number);
  for (const { indice } of candidatos.sort(porPrioridad).slice(0, faltante))
    repartidas[indice] = (repartidas[indice] ?? 0) + 1;
  return repartidas;
}

/** Lo que se reparte por peso: la base de cada parte, su tope (valor neto realizable) y su llave de desempate. */
export interface PartesParaAsignar {
  pesos: readonly number[];
  topes: readonly number[];
  llaves?: readonly string[];
}

/**
 * Reparte por peso sin pasar de cada tope; lo que no cabe en un renglón topado pasa a los que aún tienen lugar, siguiendo
 * el mismo orden de residuos, y lo que no cabe en ninguno queda como `sobrante`.
 */
export function asignarConTope(total: number, { pesos, topes, llaves = [] }: PartesParaAsignar) {
  const partes = pesos.map(() => 0);
  let porAsignar = total;
  const conLugar = (indice: number) => (partes[indice] ?? 0) < (topes[indice] ?? 0);
  let libres = pesos.flatMap((peso, indice) => (peso > 0 && conLugar(indice) ? [indice] : []));
  while (porAsignar > 0 && libres.length > 0) {
    const reparto = repartirEnProporcion(
      porAsignar,
      libres.map((indice) => pesos[indice] ?? 0),
      libres.map((indice) => llaves[indice] ?? ''),
    );
    let usado = 0;
    libres.forEach((indice, orden) => {
      const parte = Math.min(reparto[orden] ?? 0, (topes[indice] ?? 0) - (partes[indice] ?? 0));
      partes[indice] = (partes[indice] ?? 0) + parte;
      usado += parte;
    });
    if (usado === 0) break;
    porAsignar -= usado;
    libres = libres.filter(conLugar);
  }
  return { partes, sobrante: porAsignar };
}
