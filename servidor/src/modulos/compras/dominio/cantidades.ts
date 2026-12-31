/** Cantidades con cuatro decimales como enteros (diezmilésimas), para sumarlas y compararlas sin redondeos. */
const DECIMALES = 4;

export function aDiezmilesimas(texto: string): bigint {
  const negativa = texto.startsWith('-');
  const [enteros = '0', fraccion = ''] = texto.replace('-', '').split('.');
  const valor = BigInt(enteros + fraccion.padEnd(DECIMALES, '0').slice(0, DECIMALES));
  return negativa ? -valor : valor;
}

export function deDiezmilesimas(valor: bigint): string {
  const signo = valor < 0n ? '-' : '';
  const texto = (valor < 0n ? -valor : valor).toString().padStart(DECIMALES + 1, '0');
  return `${signo}${texto.slice(0, -DECIMALES)}.${texto.slice(-DECIMALES)}`;
}

/** `valor × parte / todo`, redondeado a la unidad más cercana. */
export const enProporcion = (valor: bigint, parte: bigint, todo: bigint): bigint =>
  (valor * parte * 2n + todo) / (todo * 2n);
