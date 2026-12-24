import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';

/** Libras que tiene un kilogramo (`docs/modulos/diseno-ganaderia.md` §7). */
export const LIBRAS_POR_KILO = 2.20462;

export type UnidadDePeso = 'kg' | 'lb';

const DECIMALES = 2;

const redondear = (valor: number): number => Number(valor.toFixed(DECIMALES));

/** De kilos a libras, con dos decimales. */
export const kilosALibras = (kilos: number): number => redondear(kilos * LIBRAS_POR_KILO);

/** De libras a kilos, con dos decimales. */
export const librasAKilos = (libras: number): number => redondear(libras / LIBRAS_POR_KILO);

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

/** La unidad escrita en la configuración, o libras si no es válida (así se negocia el ganado en Guatemala). */
export const unidadDePesoValida = (valor: unknown): UnidadDePeso => (valor === 'kg' ? 'kg' : 'lb');
