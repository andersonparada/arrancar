import { aEscalado, dividirRedondeando } from '../formula/escala.js';
import { fraccion, sumar, type Fraccion } from './fraccion.js';

function escalado(texto: string): bigint {
  const valor = aEscalado(texto);
  if (valor === null) throw new Error(`"${texto}" no es un número con hasta cuatro decimales.`);
  return valor;
}

/** Un monto en quetzales escrito con hasta cuatro decimales (`"35.0000"`) como centavos exactos (una fracción). */
export const centavosDeTexto = (texto: string): Fraccion => fraccion(escalado(texto), 100);

/** Un número escrito (`"1.50"`) como fracción: días, horas, unidades. */
export const numeroDeTexto = (texto: string): Fraccion => fraccion(escalado(texto), 10_000);

/** Un porcentaje escrito (`"4.8300"`) como la fracción por la que se multiplica (`0.0483`). */
export const porcentajeDeTexto = (texto: string): Fraccion => fraccion(escalado(texto), 1_000_000);

/** Centavos enteros como fracción, para multiplicarlos por días o porcentajes sin perder nada. */
export const deCentavosEnteros = (centavos: number): Fraccion => fraccion(centavos);

/** El porcentaje de un monto en centavos, redondeado a centavos (la mitad hacia arriba). */
export function porcentajeDe(centavos: number, porcentaje: string): number {
  const { num, den } = porcentajeDeTexto(porcentaje);
  return Number(dividirRedondeando(BigInt(centavos) * num, den));
}

/** El porcentaje de un monto con varias tasas sumadas antes de redondear (una sola contribución, p. ej. laboral más patronal). */
export function porcentajesSumadosDe(centavos: number, porcentajes: readonly string[]): number {
  const tasa = porcentajes.map(porcentajeDeTexto).reduce(sumar);
  const { num, den } = tasa;
  return Number(dividirRedondeando(BigInt(centavos) * num, den));
}
