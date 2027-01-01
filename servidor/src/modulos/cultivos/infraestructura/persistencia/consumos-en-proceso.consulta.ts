import { and, eq, gt, inArray, ne, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclos } from './ciclos.tablas.js';

/** De esas aplicaciones, las de un ciclo que a `fecha` no estaba cerrado. */
export async function aplicacionesDeCiclosAbiertos(ids: string[], fecha: string): Promise<string[]> {
  if (ids.length === 0) return [];
  const filas = await transaccionEnCurso()
    .select({ id: aplicaciones.id })
    .from(aplicaciones)
    .innerJoin(ciclos, eq(ciclos.id, aplicaciones.cicloId))
    .where(and(inArray(aplicaciones.id, ids), or(ne(ciclos.estado, 'cerrado'), gt(ciclos.fechaDeCierre, fecha))));
  return filas.map((fila) => fila.id);
}
