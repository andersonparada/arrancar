/** Lo que hace falta de un producto del cultivo para saber cuál sale en un destino. */
export interface ProductoDeUnDestino {
  articuloId: string;
  papel: string;
  /** El destino al que pertenece; nulo sale en cualquier destino. */
  destinoId: string | null;
}

/** El principal del cultivo que sale en el destino: el de su destino o el que no tiene destino. */
export function principalDelDestino<Producto extends ProductoDeUnDestino>(
  delCultivo: readonly Producto[],
  destinoId: string | null,
): Producto | null {
  const principales = delCultivo.filter((producto) => producto.papel === 'principal');
  return (
    principales.find((producto) => producto.destinoId === destinoId && destinoId !== null) ??
    principales.find((producto) => producto.destinoId === null) ??
    null
  );
}

/**
 * El precio de catálogo de un artículo para un destino: el de su fila de ese destino o, si no tiene, el de la fila sin
 * destino. Nunca el de otro destino: el mismo maíz vale distinto según sea grano, semilla o elote. Si la fila que toca
 * no tiene precio, no se salta a otra.
 */
export function precioDeCatalogo(
  delCultivo: readonly { articuloId: string; destinoId: string | null; precioDeReferencia: string | null }[],
  { articuloId, destinoId }: { articuloId: string; destinoId: string | null },
): string | null {
  const delArticulo = delCultivo.filter((producto) => producto.articuloId === articuloId);
  const fila =
    delArticulo.find((producto) => producto.destinoId === destinoId) ??
    delArticulo.find((producto) => producto.destinoId === null);
  return fila?.precioDeReferencia ?? null;
}
