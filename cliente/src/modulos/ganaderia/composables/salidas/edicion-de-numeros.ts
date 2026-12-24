import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';

/**
 * Lo que comparten los formularios de compras, ventas y bajas para escribir pesos, precios y fechas de guía: los
 * campos son texto y el servidor recibe `null` en lo vacío.
 */

/** Un número mayor que cero con hasta `decimales` decimales, con punto; `null` si el texto no sirve o está vacío. */
export function numeroPositivoONulo(texto: string, decimales: number): string | null {
  const limpio = sinMiles(texto.trim());
  const patron = new RegExp(`^\\d{1,12}(\\.\\d{1,${decimales}})?$`);
  return patron.test(limpio) && Number(limpio) > 0 ? limpio : null;
}

/** Hay algo escrito y no es un número válido. */
export const estaMalEscrito = (texto: string, decimales: number): boolean =>
  texto.trim() !== '' && numeroPositivoONulo(texto, decimales) === null;

/** Si hay fecha de la guía sin su número, o el número de la guía pasa de 40 letras. */
export function erroresDeGuia(guia: string, fecha: string): Record<string, string> {
  const errores: Record<string, string> = {};
  if (fecha && !guia.trim()) errores.guiaDeMovilizacion = 'La fecha de la guía necesita el número de la guía.';
  if (guia.trim().length > 40) errores.guiaDeMovilizacion = 'El número de la guía lleva hasta 40 letras.';
  return errores;
}

/** Cuántas cabezas hay de cada sexo, para decirlo en el resumen («8 hembras y 4 machos»). */
export function frasePorSexo(hembras: number, machos: number): string {
  const partes = [
    hembras ? `${hembras} ${hembras === 1 ? 'hembra' : 'hembras'}` : null,
    machos ? `${machos} ${machos === 1 ? 'macho' : 'machos'}` : null,
  ].filter(Boolean);
  return partes.join(' y ');
}

/** «1 animal» o «12 animales». */
export const cuantosAnimales = (cabezas: number): string => `${cabezas} ${cabezas === 1 ? 'animal' : 'animales'}`;
