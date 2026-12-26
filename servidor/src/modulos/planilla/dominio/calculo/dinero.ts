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

const DIEZ_MIL = 10_000n;
/** Cubre las horas de cualquier jornada de hasta 9 horas en cuartos; con 36 nunca hay dos candidatas. */
const MAYOR_DENOMINADOR = 36n;

/**
 * La parte de un día guardada con cuatro decimales, leída como la fracción que representa (`3333` es un tercio), para
 * que 2 de 6 horas paguen un tercio exacto. Si ninguna la redondea a ese número, el número tal cual.
 */
export function parteDeDiezmilesimas(guardada: bigint | number): Fraccion {
  const valor = BigInt(guardada);
  for (let den = 1n; den <= MAYOR_DENOMINADOR; den += 1n) {
    const num = dividirRedondeando(valor * den, DIEZ_MIL);
    if (dividirRedondeando(num * DIEZ_MIL, den) === valor) return fraccion(num, den);
  }
  return fraccion(valor, DIEZ_MIL);
}

/** Igual, desde el texto de la base (`"0.3333"`). */
export const parteDeTexto = (texto: string): Fraccion => parteDeDiezmilesimas(escalado(texto));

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
