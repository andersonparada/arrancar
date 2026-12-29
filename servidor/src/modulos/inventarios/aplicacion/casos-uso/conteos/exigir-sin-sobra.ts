import { ArticuloSinExistencia } from '../../../dominio/lleva-existencia.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

/**
 * De lo que no lleva existencia solo se cuenta lo que quedaba en la lista, y nunca más de lo que hay: un sobrante sería
 * una entrada.
 * @throws ArticuloSinExistencia
 */
export async function exigirSinSobra(
  { conteos }: Pick<DependenciasDeConteos, 'conteos'>,
  datos: { conteoId: string; loteId: string | null; contado: bigint; articulo: ArticuloParaMovimiento },
): Promise<void> {
  const { conteoId, loteId, contado, articulo } = datos;
  const linea = (await conteos.existenciaDeLasLineas(conteoId, new Date())).find(
    (existencia) => existencia.articuloId === articulo.id && existencia.loteId === loteId,
  );
  if (!linea || contado > linea.cantidad) throw new ArticuloSinExistencia(articulo.codigo);
}
