/** Aritmética exacta: un valor es un entero `bigint` en una escala de decimales. Nunca `number` ni punto flotante. */
const FORMA = /^(\d{1,14})(?:\.(\d{1,10}))?$/;

export const potencia = (decimales: number) => 10n ** BigInt(decimales);

/** `"1.25"` en escala 4 → `12500n`. `null` si no es un decimal sin signo de hasta 10 decimales que quepa. */
export function aEscala(texto: string, escala: number): bigint | null {
  const partes = FORMA.exec(texto);
  if (!partes) return null;
  const [, enteros = '0', decimales = ''] = partes;
  if (decimales.length > escala) return null;
  return BigInt(enteros) * potencia(escala) + BigInt(decimales.padEnd(escala, '0') || '0');
}

/** División de enteros positivos redondeando la mitad hacia arriba. */
export const dividirRedondeando = (dividendo: bigint, divisor: bigint): bigint =>
  (2n * dividendo + divisor) / (2n * divisor);

/** El valor como texto, con al menos `minimo` decimales (los ceros que sobran se quitan). */
export function deEscala(valor: bigint, escala: number, minimo = escala): string {
  const base = potencia(escala);
  const completo = escala === 0 ? '' : String(valor % base).padStart(escala, '0');
  let decimales = completo.replace(/0+$/, '');
  decimales = decimales.padEnd(minimo, '0');
  return decimales ? `${valor / base}.${decimales}` : String(valor / base);
}
