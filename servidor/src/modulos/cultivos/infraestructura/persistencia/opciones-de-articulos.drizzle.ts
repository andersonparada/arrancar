import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OpcionDeReferencia } from '../../../core/intercambio/aplicacion/columnas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';

/** Los artículos de la empresa que se pueden escribir por nombre o código en un Excel de Cultivos. */
export async function opcionesDeArticulos(): Promise<OpcionDeReferencia[]> {
  const filas = await transaccionEnCurso()
    .select({ id: articulos.id, nombre: articulos.nombre, codigo: articulos.codigo })
    .from(articulos)
    .orderBy(asc(articulos.nombre));
  return filas;
}
