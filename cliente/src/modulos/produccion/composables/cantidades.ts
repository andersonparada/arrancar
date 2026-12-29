/** Cuentas exactas con las cantidades escritas (4 decimales, como las manda el servidor). */

const ESCALA = 10_000;

export const aDiezmilesimas = (texto: string): number => Math.round(Number(texto || '0') * ESCALA);

export const deDiezmilesimas = (valor: number): string => String(valor / ESCALA);

/** «75.0000» → «75», «6.6700» → «6.67». */
export const sinCeros = (texto: string): string => deDiezmilesimas(aDiezmilesimas(texto));

export const sumar = (a: string, b: string): string => deDiezmilesimas(aDiezmilesimas(a) + aDiezmilesimas(b));

export const restar = (de: string, cuanto: string): string =>
  deDiezmilesimas(Math.max(0, aDiezmilesimas(de) - aDiezmilesimas(cuanto)));

export const esMayor = (a: string, b: string): boolean => aDiezmilesimas(a) > aDiezmilesimas(b);

export const esPositiva = (texto: string): boolean => aDiezmilesimas(texto) > 0;

/** Una cantidad no negativa con hasta 4 decimales, como la acepta el servidor. */
export const esCantidad = (texto: string): boolean => /^\d{1,9}(\.\d{1,4})?$/.test(texto);

/** De cuánto en cuánto suben y bajan los botones − y +, según el tamaño de la cantidad propuesta. */
export function pasoDe(propuesta: string): number {
  const valor = Number(propuesta);
  if (valor >= 200) return 10;
  if (valor >= 20) return 1;
  return valor >= 2 ? 0.5 : 0.1;
}

/** La cantidad tras pulsar − (`sentido` -1) o + (1); nunca baja de cero. */
export const mover = (cantidad: string, paso: number, sentido: 1 | -1): string =>
  deDiezmilesimas(Math.max(0, aDiezmilesimas(cantidad) + sentido * Math.round(paso * ESCALA)));
