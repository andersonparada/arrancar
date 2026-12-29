/** Lo que se elige en un renglón de la factura de algo que se hace al momento, sin Vue: se pregunta por toda su cantidad. */
import { cantidadEnDiezmilesimas } from '../unidades-del-carrito';
import {
  faltaEnElRenglon,
  pasosDe,
  resumenDePreparados,
  type CatalogoConOpciones,
  type PasoDeOpciones,
} from '../opciones-de-venta';
import type { LineaEnFactura } from './edicion-de-factura';

export interface OpcionesDelRenglon {
  resumen: string[];
  /** Falta elegir algo, o la cantidad cambió después de elegir. */
  falta: boolean;
  /** Sin cantidad no se sabe cuánto preguntar. */
  sinCantidad: boolean;
}

export const cantidadDelRenglon = ({ cantidad }: LineaEnFactura): number =>
  (cantidadEnDiezmilesimas(cantidad) ?? 0) / 10_000;

export const pasosDelRenglon = (catalogo: CatalogoConOpciones, linea: LineaEnFactura): PasoDeOpciones[] =>
  linea.productoId ? pasosDe(catalogo, linea.productoId, cantidadDelRenglon(linea) || 1) : [];

/** `null` si el producto del renglón no pregunta nada. */
export function opcionesDelRenglon(catalogo: CatalogoConOpciones, linea: LineaEnFactura): OpcionesDelRenglon | null {
  const pasos = pasosDelRenglon(catalogo, linea);
  if (pasos.length === 0) return null;
  const preparados = linea.preparados ?? [];
  const sinCantidad = cantidadDelRenglon(linea) === 0;
  return {
    resumen: resumenDePreparados(preparados),
    falta: !sinCantidad && faltaEnElRenglon(pasos, preparados),
    sinCantidad,
  };
}

export function problemaDeOpciones(renglones: readonly (OpcionesDelRenglon | null)[]): string | null {
  const indice = renglones.findIndex((renglon) => renglon?.falta);
  return indice < 0 ? null : `Renglón ${indice + 1}: toque «Elegir» y complete lo que lleva.`;
}
