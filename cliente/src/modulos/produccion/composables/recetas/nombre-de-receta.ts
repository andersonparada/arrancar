import { enFrase } from '@/modulos/core/utilidades/unidades';
import type { EdicionDeReceta } from './edicion-de-receta';
import { sePesaTodo } from './pregunta-de-lo-normal';
import type { CatalogosDeReceta } from './usar-catalogos-de-receta';

type Catalogos = Pick<CatalogosDeReceta, 'nombreDe'> & Partial<Pick<CatalogosDeReceta, 'unidadBaseDe'>>;

const LARGO_MAXIMO = 120;

const enLista = (nombres: string[]): string =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

/**
 * El nombre de una receta de varios productos que se deja sin nombrar: «Despiece de…» solo si todo se pesa (una res en
 * cortes); si no, lo que sale («Queso fresco, crema y suero»).
 */
export function nombrePorOmision(edicion: EdicionDeReceta, { nombreDe, unidadBaseDe }: Catalogos): string {
  const materia = nombreDe(edicion.materia.articulos[0]!.articuloId ?? '');
  const salen = edicion.productos.flatMap((p) => (p.articuloId ? [nombreDe(p.articuloId)] : []));
  const despiece = !!unidadBaseDe && sePesaTodo(edicion, unidadBaseDe);
  const nombre = despiece ? `Despiece de ${materia}` : enLista(salen.map((n, i) => (i ? enFrase(n) : n)));
  return (nombre || materia).slice(0, LARGO_MAXIMO);
}
