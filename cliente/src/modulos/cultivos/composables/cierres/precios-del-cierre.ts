import type { PropuestaDeCierre } from '../../servicios/cierres.api';
import type { DatoQueFalta } from './dato-que-falta';

export type OrigenDelPrecio = 'cosecha' | 'anotado' | 'catalogo';

/** De dónde sale cada precio, dicho como se lee junto al producto. */
export const TEXTO_DEL_ORIGEN: Record<OrigenDelPrecio, string> = {
  cosecha: 'de la cosecha',
  anotado: 'anotado al cerrar',
  catalogo: 'del catálogo',
};

/** Un producto con el precio que usa el cierre. Solo se edita lo anotado y lo del catálogo; el de la cosecha se corrige en la cosecha. */
export interface PrecioDeLaVentana {
  articuloId: string;
  nombre: string;
  origen: OrigenDelPrecio;
  /** El precio vigente que mandó el servidor; nulo sin `costos.ver` o si el catálogo no lo tiene. */
  precio: string | null;
  editable: boolean;
}

/**
 * Los precios que se muestran: todos los de la propuesta, más los artículos que ya tienen algo escrito (para que un
 * recálculo no les quite el campo a media cifra) y el que el servidor pidió. Ordenados por nombre de producto.
 */
export function preciosDeLaVentana(entrada: {
  propuesta: PropuestaDeCierre | null;
  anotados: Record<string, string>;
  nombres: Record<string, string>;
  pedido: DatoQueFalta | null;
}): PrecioDeLaVentana[] {
  const { propuesta, anotados, nombres, pedido } = entrada;
  const porArticulo = new Map<string, PrecioDeLaVentana>();
  const nombreDe = (id: string) => nombres[id] ?? porArticulo.get(id)?.nombre ?? 'Producto';
  const poner = (precio: Omit<PrecioDeLaVentana, 'nombre' | 'editable'> & { nombre?: string }) =>
    porArticulo.set(precio.articuloId, {
      ...precio,
      nombre: precio.nombre ?? nombreDe(precio.articuloId),
      editable: precio.origen !== 'cosecha',
    });
  for (const id of Object.keys(anotados)) poner({ articuloId: id, origen: 'anotado', precio: null });
  if (pedido?.tipo === 'precio')
    poner({ articuloId: pedido.articuloId, origen: 'catalogo', precio: null, nombre: pedido.producto });
  for (const { articuloId, origen, precio } of propuesta?.preciosDeReferencia ?? [])
    poner({ articuloId, origen, precio });
  return [...porArticulo.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
