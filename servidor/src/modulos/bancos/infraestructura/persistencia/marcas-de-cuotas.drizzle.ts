import { and, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuotasDeTarjeta } from './cuotas-de-tarjeta.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/**
 * Reemplaza las cuotas marcadas en la conciliación: marca las que llegan y suelta las demás. Después, el cargo de una
 * compra en cuotas queda conciliado en la conciliación en que se marcó su última cuota (todas marcadas, alguna en esta).
 * Quien llama ya soltó, en `movimientos`, el cargo de lo que se desmarcó.
 */
export async function guardarMarcasDeCuotasDe(conciliacionId: string, cuotaIds: string[]): Promise<void> {
  const transaccion = transaccionEnCurso();
  if (cuotaIds.length > 0) {
    await transaccion.update(cuotasDeTarjeta).set({ conciliacionId }).where(inArray(cuotasDeTarjeta.id, cuotaIds));
  }
  await transaccion
    .update(cuotasDeTarjeta)
    .set({ conciliacionId: null })
    .where(
      and(
        eq(cuotasDeTarjeta.conciliacionId, conciliacionId),
        cuotaIds.length > 0 ? notInArray(cuotasDeTarjeta.id, cuotaIds) : undefined,
      ),
    );
  await conciliarCargosCompletos(conciliacionId);
}

/** Los cargos con todas sus cuotas marcadas y alguna en esta conciliación quedan conciliados en ella. */
export async function conciliarCargosCompletos(conciliacionId: string): Promise<void> {
  const deEsteCargo = (condicion: ReturnType<typeof isNull> | ReturnType<typeof eq>) =>
    sql`exists (select 1 from ${cuotasDeTarjeta} where ${cuotasDeTarjeta.movimientoId} = ${movimientos.id} and ${condicion})`;
  await transaccionEnCurso()
    .update(movimientos)
    .set({ conciliacionId })
    .where(
      and(
        deEsteCargo(eq(cuotasDeTarjeta.conciliacionId, conciliacionId)),
        sql`not ${deEsteCargo(isNull(cuotasDeTarjeta.conciliacionId))}`,
      ),
    );
}
