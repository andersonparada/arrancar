import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';

/** Libras que tiene un kilogramo (`docs/modulos/diseno-ganaderia.md` §7). */
export const LIBRAS_POR_KILO = 2.20462;

export type UnidadDePeso = 'kg' | 'lb';

const DECIMALES = 2;

const redondear = (valor: number): number => Number(valor.toFixed(DECIMALES));

/** De libras a kilos, con dos decimales. */
export const librasAKilos = (libras: number): number => redondear(libras / LIBRAS_POR_KILO);

/**
 * De kilos a libras para mostrar. El peso se guarda en kilos con dos decimales, así que 850 lb quedan como 385.55 kg y
 * la cuenta directa daría 849.99: se muestra la cifra más corta que vuelve a guardar los mismos kilos.
 */
export function kilosALibras(kilos: number): number {
  const libras = kilos * LIBRAS_POR_KILO;
  const corta = [0, 1]
    .map((decimales) => Number(libras.toFixed(decimales)))
    .find((candidata) => librasAKilos(candidata) === redondear(kilos));
  return corta ?? redondear(libras);
}

/** Un peso guardado en kilos, en la unidad con que la empresa lo quiere ver. */
export const pesoParaMostrar = (kilos: number, unidad: UnidadDePeso): number =>
  unidad === 'lb' ? kilosALibras(kilos) : redondear(kilos);

/**
 * Lo que el operador escribió, en la unidad que la empresa usa, convertido a kilos (como se guarda). Devuelve `null` si
 * no es un número mayor que cero o trae más de dos decimales: no se redondea lo escrito (la coma solo separa miles).
 */
export function pesoEscritoEnKilos(texto: string, unidad: UnidadDePeso): number | null {
  if (errorDeCifra(texto)) return null;
  const valor = Number(sinMiles(texto.trim()));
  if (!texto.trim() || !Number.isFinite(valor) || valor <= 0) return null;
  return unidad === 'lb' ? librasAKilos(valor) : redondear(valor);
}

/** Cuatro decimales, los que guarda el precio, sin ceros de relleno. */
// La holgura evita que 27.55775 baje por cómo lo guarda el punto flotante.
const comoPrecio = (valor: number): string => String(Math.round(valor * 10_000 + 1e-6) / 10_000);

/** El precio escrito por la unidad de la empresa, como se guarda: por kilo. */
export const precioPorKilo = (precio: string, unidad: UnidadDePeso): string =>
  unidad === 'lb' ? comoPrecio(Number(precio) * LIBRAS_POR_KILO) : precio;

/** El precio guardado por kilo, en la unidad de la empresa. */
export const precioPorUnidad = (porKilo: string, unidad: UnidadDePeso): string =>
  unidad === 'lb' ? comoPrecio(Number(porKilo) / LIBRAS_POR_KILO) : porKilo;

/** La unidad como se dice: «libra» o «kilo». */
export const nombreDeLaUnidad = (unidad: UnidadDePeso): string => (unidad === 'lb' ? 'libra' : 'kilo');

/** La unidad escrita en la configuración, o libras si no es válida (así se negocia el ganado en Guatemala). */
export const unidadDePesoValida = (valor: unknown): UnidadDePeso => (valor === 'kg' ? 'kg' : 'lb');
