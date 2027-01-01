import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { esUnaFactura, TIPOS_SAT } from './tipos-de-documento-sat';

const FAMILIAS_DE_FACTURA = new Set(TIPOS_SAT.filter(({ codigo }) => esUnaFactura(codigo)).map((t) => t.familia));

/** De lo que Inventarios aún espera recibir, si hay algo de esa factura. */
export const quedaPorRecibir = (lineas: readonly { documentoId: string }[], documentoId: string): boolean =>
  lineas.some((linea) => linea.documentoId === documentoId);

/** A dónde ir a meter a la bodega lo que trae una factura con mercadería; `null` si no hay nada que recibir. */
export function rutaParaRecibirEnBodega(ficha: Pick<FichaDeDocumento, 'estado' | 'tipo' | 'numero' | 'lineas'>) {
  const conMercaderia = ficha.lineas.some((linea) => linea.esInventario);
  if (ficha.estado !== 'vigente' || !FAMILIAS_DE_FACTURA.has(ficha.tipo) || !conMercaderia) return null;
  return { name: 'inventarios.por-recibir', query: { buscar: ficha.numero } };
}
