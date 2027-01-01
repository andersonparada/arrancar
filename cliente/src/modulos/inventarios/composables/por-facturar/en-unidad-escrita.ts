import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';

/** Una cantidad como se anotó y como quedó en la unidad base. */
export interface CantidadAnotada {
  cantidad: string;
  cantidadEscrita: string | null;
}

/** Si se anotó en otra unidad (quintales de un artículo en libras) hay que mostrar las dos. */
export const fueConvertida = ({ cantidad, cantidadEscrita }: CantidadAnotada): boolean =>
  cantidadEscrita !== null && Number(cantidadEscrita) !== Number(cantidad);

/** Cuánto es en la unidad en que se anotó una cantidad de la unidad base, con hasta 4 decimales. */
export function aLaUnidadEscrita(enBase: string, anotada: CantidadAnotada): string {
  if (!fueConvertida(anotada) || Number(anotada.cantidad) === 0) return String(Number(enBase));
  const escrita = (Number(enBase) * Number(anotada.cantidadEscrita)) / Number(anotada.cantidad);
  return String(Math.round(escrita * 10_000) / 10_000);
}

export interface UnidadesDeLaCantidad {
  base: string;
  escrita: string | null;
}

const con = (cantidad: string, unidad: string) => `${formatearCantidadDeInventario(cantidad)} ${unidad}`.trim();

/** «20 qq (2,000 Libra)»; sin conversión, solo la cantidad. */
export function textoDeCantidad(anotada: CantidadAnotada, unidades: UnidadesDeLaCantidad): string {
  const enBase = con(anotada.cantidad, unidades.base);
  if (!fueConvertida(anotada) || !unidades.escrita) return enBase;
  return `${con(anotada.cantidadEscrita!, unidades.escrita)} (${enBase})`;
}

/** Una cantidad de la unidad base (lo pendiente) dicha en la unidad en que se anotó. */
export function textoEnUnidadEscrita(enBase: string, anotada: CantidadAnotada, unidades: UnidadesDeLaCantidad): string {
  if (!fueConvertida(anotada) || !unidades.escrita) return con(enBase, unidades.base);
  return con(aLaUnidadEscrita(enBase, anotada), unidades.escrita);
}
