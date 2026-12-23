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
 * El producto con que se calcula la renta en porcentaje sin devengos: el artículo del contrato, si es un producto del
 * cultivo que sale en el destino del ciclo; si no, el principal de ese destino.
 */
export function productoDeLaRenta<Producto extends ProductoDeUnDestino>(
  delCultivo: readonly Producto[],
  { destinoId, articuloId }: { destinoId: string | null; articuloId: string | null },
): Producto | null {
  const delContrato = delCultivo.find(
    (producto) =>
      producto.articuloId === articuloId && (producto.destinoId === null || producto.destinoId === destinoId),
  );
  return delContrato ?? principalDelDestino(delCultivo, destinoId);
}
