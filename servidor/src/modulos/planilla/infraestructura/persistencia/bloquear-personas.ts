import { asc, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { trabajadores } from './trabajadores.tablas.js';

/** En orden de `id`, para que dos transacciones con las mismas personas no se bloqueen en cruz. */
export async function bloquearPersonas(trabajadorIds: string[]): Promise<void> {
  if (trabajadorIds.length === 0) return;
  await transaccionEnCurso()
    .select({ id: trabajadores.id })
    .from(trabajadores)
    .where(inArray(trabajadores.id, trabajadorIds))
    .orderBy(asc(trabajadores.id))
    .for('no key update');
}
