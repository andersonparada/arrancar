import { aDiezmilesimas } from './dosis.js';
import { CosechaInvalida } from './errores-de-cosechas.js';

/** Un número con hasta `escala` decimales como entero escalado (`"2.5"`, 3 → `2500`). */
export function escalar(texto: string, escala: number): bigint {
  const [enteros = '0', decimales = ''] = texto.trim().split('.');
  return BigInt(enteros + decimales.padEnd(escala, '0').slice(0, escala));
}

/**
 * Lo medido por volumen, en toneladas con cuatro decimales (mitad hacia arriba): volumen en m³ por densidad en t/m³
 * (`diseno-cultivos.md` §22.3). Pasarlo a la unidad base del artículo es de quien conoce las unidades.
 */
export function toneladasDeVolumen(volumenM3: string, densidadTM3: string): string {
  const producto = escalar(volumenM3, 3) * escalar(densidadTM3, 3);
  const diezmilesimas = (producto + 50n) / 100n;
  const texto = diezmilesimas.toString().padStart(5, '0');
  return `${texto.slice(0, -4)}.${texto.slice(-4)}`;
}

/** Lo que entra a la bodega y, si hubo merma normal, lo que se midió antes de ella; ambos en diezmilésimas. */
export interface MedidaDeProducto {
  neta: bigint;
  bruta: bigint | null;
}

/**
 * La cantidad que entra: lo medido por (1 − merma normal), redondeado a diezmilésimas. El costo no baja, así que sube
 * el costo unitario (sección 13.13). Sin merma no hay cantidad bruta.
 * @throws CosechaInvalida si la cantidad no es mayor que cero o la merma deja la cantidad en cero.
 */
export function medirProducto(medido: string, mermaNormalPct: string | null): MedidaDeProducto {
  const medida = aDiezmilesimas(medido);
  if (medida <= 0n) throw new CosechaInvalida('Cada producto lleva una cantidad mayor que cero.');
  const merma = mermaNormalPct === null ? 0n : escalar(mermaNormalPct, 2);
  if (merma === 0n) return { neta: medida, bruta: null };
  const neta = (medida * (10_000n - merma) + 5_000n) / 10_000n;
  if (neta <= 0n) throw new CosechaInvalida('La merma normal deja la cantidad en cero.');
  return { neta, bruta: medida };
}
