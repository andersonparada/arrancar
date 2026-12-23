import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';

/** Una salida del kardex hecha por la venta y el origen con que se le ordenó a Inventarios. */
export interface SalidaDeLaVenta {
  origenId: string;
  /** Nulo si la venta no tiene documento propio a la vista. */
  documentoId: string | null;
}

/**
 * La salida de la venta (solo si alguna línea salió con ella) y la de cada línea que se descargó después, cuyo origen
 * es la línea.
 */
export function salidasDeLaVenta(venta: VentaParaAnular): SalidaDeLaVenta[] {
  const { id, documentoDeInventarioId, descargas, salidasPosteriores } = venta;
  const posteriores = salidasPosteriores.map(({ lineaId, documentoId }) => ({ origenId: lineaId, documentoId }));
  if (descargas.hechas === salidasPosteriores.length) return posteriores;
  return [{ origenId: id, documentoId: documentoDeInventarioId }, ...posteriores];
}
