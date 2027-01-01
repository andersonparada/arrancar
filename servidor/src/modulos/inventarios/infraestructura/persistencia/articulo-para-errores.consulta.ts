import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ArticuloDeUnError } from '../../dominio/costeo/errores.js';
import { articulos } from './articulos.tablas.js';
import { unidades } from './unidades.tablas.js';

/** El nombre y la unidad base de un artículo, para decir cuál es el que no alcanza. */
export async function articuloParaUnError(articuloId: string): Promise<ArticuloDeUnError | null> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: articulos.nombre, unidad: unidades.nombre })
    .from(articulos)
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .where(eq(articulos.id, articuloId));
  return fila ?? null;
}
