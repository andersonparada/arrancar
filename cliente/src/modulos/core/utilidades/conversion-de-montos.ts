/**
 * Conversión de montos entre quetzales y otra moneda, solo para mostrar: el servidor manda y calcula igual (enteros
 * en centavos, tipo escalado × 10⁸, redondeo desde la mitad alejándose de cero). Sin Vue.
 */

import { sinMiles } from './numero-escrito';

const ESCALA = 8;
const FACTOR = 10n ** BigInt(ESCALA);
const FORMATO_DE_TIPO = /^(\d{1,8})(?:\.(\d{1,8}))?$/;
const FORMATO_DE_MONTO = /^(-)?(\d+)(?:\.(\d{1,2}))?$/;

/** El tipo de cambio escrito (`7.64489`) como entero × 10⁸, o `null` si no es un decimal positivo válido. */
export function tipoEscalado(texto: string): bigint | null {
  const partes = FORMATO_DE_TIPO.exec(sinMiles(texto).trim());
  if (!partes) return null;
  const escalado = BigInt(partes[1]! + (partes[2] ?? '').padEnd(ESCALA, '0'));
  return escalado > 0n ? escalado : null;
}

/** Un monto de texto (`1234.5`) en centavos enteros, o `null` si no tiene el formato (hasta 2 decimales). */
export function aCentavos(texto: string): number | null {
  const partes = FORMATO_DE_MONTO.exec(sinMiles(texto).trim());
  if (!partes) return null;
  const centavos = Number(`${partes[2]}${(partes[3] ?? '').padEnd(2, '0')}`);
  if (!Number.isSafeInteger(centavos)) return null;
  return partes[1] ? -centavos : centavos;
}

/** Centavos enteros como texto con dos decimales (`123456` es `1234.56`). */
export function centavosATexto(centavos: number): string {
  const absoluto = Math.abs(centavos);
  const entera = Math.trunc(absoluto / 100);
  const fraccion = String(absoluto % 100).padStart(2, '0');
  return `${centavos < 0 ? '-' : ''}${entera}.${fraccion}`;
}

/** Cociente redondeado desde la mitad (alejándose de cero); el divisor es positivo. */
function dividirRedondeando(numerador: bigint, divisor: bigint): bigint {
  const absoluto = numerador < 0n ? -numerador : numerador;
  const cociente = (absoluto * 2n + divisor) / (divisor * 2n);
  return numerador < 0n ? -cociente : cociente;
}

/** Centavos de la moneda extranjera → centavos de quetzal, con el tipo en quetzales por unidad. */
export function aQuetzales(centavosEnMoneda: number, tipo: bigint): number {
  return Number(dividirRedondeando(BigInt(centavosEnMoneda) * tipo, FACTOR));
}

/** Centavos de quetzal → centavos de la moneda extranjera, con el tipo en quetzales por unidad. */
export function aMoneda(centavosEnQuetzales: number, tipo: bigint): number {
  return Number(dividirRedondeando(BigInt(centavosEnQuetzales) * FACTOR, tipo));
}

const compararResiduos = (a: { indice: number; residuo: bigint }, b: { indice: number; residuo: bigint }): number => {
  if (a.residuo === b.residuo) return a.indice - b.indice;
  return a.residuo > b.residuo ? -1 : 1;
};

/**
 * Reparte `total` (centavos) en proporción a `pesos` por el método del mayor residuo: cada parte recibe su cociente
 * entero y los centavos que sobran van a los mayores residuos (a igualdad, a la primera), así la suma cuadra al
 * centavo. Con todos los pesos en cero, o sin pesos, devuelve ceros.
 */
export function repartirPorMayorResiduo(total: number, pesos: number[]): number[] {
  const suma = pesos.reduce((acumulado, peso) => acumulado + BigInt(peso), 0n);
  if (suma === 0n) return pesos.map(() => 0);
  const bruto = BigInt(total);
  const partes = pesos.map((peso, indice) => {
    const producto = bruto * BigInt(peso);
    const base = producto / suma;
    return { indice, base, residuo: producto - base * suma };
  });
  const sobrantes = Number(bruto - partes.reduce((acumulado, parte) => acumulado + parte.base, 0n));
  const conExtra = new Set(
    [...partes]
      .sort(compararResiduos)
      .slice(0, Math.max(sobrantes, 0))
      .map((parte) => parte.indice),
  );
  return partes.map((parte) => Number(parte.base) + (conExtra.has(parte.indice) ? 1 : 0));
}
