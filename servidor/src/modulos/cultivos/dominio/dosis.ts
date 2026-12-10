import { AplicacionInvalida } from './errores-de-aplicaciones.js';

/** Lo máximo que cabe en `numeric(14,4)`, en diezmilésimas. */
const MAXIMO_EN_DIEZMILESIMAS = 99_999_999_999_999n;

/** Una cantidad decimal de hasta 4 decimales (`"2.5"`) en diezmilésimas enteras (`25000`). */
export function aDiezmilesimas(texto: string): bigint {
  const [enteros = '0', decimales = ''] = texto.trim().split('.');
  return BigInt(enteros) * 10_000n + BigInt(decimales.padEnd(4, '0').slice(0, 4));
}

/** Diezmilésimas enteras como texto de cuatro decimales (`25000` → `"2.5000"`). */
export function deDiezmilesimas(valor: bigint): string {
  const texto = valor.toString().padStart(5, '0');
  return `${texto.slice(0, -4)}.${texto.slice(-4)}`;
}

/**
 * La dosis por hectárea de lo aplicado: cantidad (en la unidad base del artículo) entre las hectáreas tratadas. El área
 * viene en centésimas de m² (1 ha = 1,000,000 centésimas); el resultado va con cuatro decimales, redondeado.
 * @throws AplicacionInvalida si el área es tan pequeña que la dosis no cabe en el campo.
 */
export function dosisPorHectarea(entrada: { cantidad: string; areaCentesimasM2: number }): string {
  const area = BigInt(entrada.areaCentesimasM2);
  const dosis = (aDiezmilesimas(entrada.cantidad) * 1_000_000n + area / 2n) / area;
  if (dosis > MAXIMO_EN_DIEZMILESIMAS)
    throw new AplicacionInvalida('El área tratada es muy pequeña para esa cantidad.');
  return deDiezmilesimas(dosis);
}
