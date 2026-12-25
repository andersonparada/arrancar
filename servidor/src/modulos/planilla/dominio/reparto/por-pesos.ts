import { DE_LA_PERSONA, type Bolsa } from './tipos.js';

/** Los pesos fraccionarios se escalan para repartir solo con enteros. */
const ESCALA = 1_000_000;

interface Cuota {
  clave: string;
  monto: number;
  residuo: bigint;
}

/**
 * Reparte un monto en centavos según los pesos, por mayores residuos; si empatan, gana quien está primero en la bolsa. La
 * suma da exactamente el monto. Sin ningún peso, todo es de la persona.
 */
export function repartirPorPesos(total: number, pesos: ReadonlyMap<string, number>): Bolsa {
  const validos = [...pesos].map(([clave, peso]) => [clave, BigInt(Math.round(peso * ESCALA))] as const);
  const suma = validos.reduce((acumulado, [, peso]) => acumulado + peso, 0n);
  if (suma <= 0n) return new Map([[DE_LA_PERSONA, total]]);
  const cuotas: Cuota[] = validos.map(([clave, peso]) => {
    const exacto = BigInt(total) * peso;
    return { clave, monto: Number(exacto / suma), residuo: exacto % suma };
  });
  repartirSobrante(total - cuotas.reduce((acumulado, { monto }) => acumulado + monto, 0), cuotas);
  return new Map(cuotas.map(({ clave, monto }) => [clave, monto]));
}

/** Un centavo a cada uno de los mayores residuos; `sort` es estable: los empates siguen el orden. */
function repartirSobrante(sobrante: number, cuotas: readonly Cuota[]): void {
  const porResiduo = [...cuotas].sort((a, b) => (a.residuo === b.residuo ? 0 : a.residuo < b.residuo ? 1 : -1));
  for (const cuota of porResiduo.slice(0, sobrante)) cuota.monto += 1;
}

/** Suma a la bolsa lo de otra. */
export function acumular(bolsa: Bolsa, otra: ReadonlyMap<string, number>): void {
  for (const [clave, valor] of otra) bolsa.set(clave, (bolsa.get(clave) ?? 0) + valor);
}

export const totalDe = (bolsa: ReadonlyMap<string, number>): number =>
  [...bolsa.values()].reduce((suma, valor) => suma + valor, 0);
