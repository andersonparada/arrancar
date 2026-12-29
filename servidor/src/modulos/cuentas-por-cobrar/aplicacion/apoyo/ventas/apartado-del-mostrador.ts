import type { ArticuloDelMostradorDto } from '../../dto/existencias-del-mostrador.dto.js';

/** Lo que aparta una pérdida por aprobar en la bodega de la caja. */
export interface Apartado {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
}

const enDiezmilesimas = (texto: string): number => Math.round(Number(texto) * 10_000);
const resta = (de: string, cuanto: number): string => (Math.max(0, enDiezmilesimas(de) - cuanto) / 10_000).toFixed(4);
const suma = (apartados: readonly Apartado[]): number =>
  apartados.reduce((total, a) => total + enDiezmilesimas(a.cantidad), 0);

/** Quita de lo disponible (y de cada lote) lo apartado, y dice cuánto es para explicarlo al vender. */
export function sinLoApartado(
  articulo: ArticuloDelMostradorDto,
  apartados: readonly Apartado[],
): ArticuloDelMostradorDto {
  if (apartados.length === 0) return articulo;
  return {
    ...articulo,
    disponible: resta(articulo.disponible, suma(apartados)),
    apartado: (suma(apartados) / 10_000).toFixed(4),
    lotes: articulo.lotes
      .map((lote) => ({
        ...lote,
        disponible: resta(lote.disponible, suma(apartados.filter((a) => a.loteId === lote.id))),
      }))
      .filter((lote) => Number(lote.disponible) > 0),
  };
}
