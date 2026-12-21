import { and, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { abonosYReintegros } from './abonos-y-reintegros.tablas.js';

/** Lo abonado y lo reintegrado (vigentes) de un descuento, en centavos. */
export interface SumasDeAbonos {
  abonado: number;
  reintegrado: number;
}

/**
 * Lo abonado y lo reintegrado de cada descuento. La tabla tiene el mismo alcance que el descuento (RLS), así que quien ve el
 * descuento ve sus abonos. Un descuento sin abonos no aparece en el mapa.
 */
export async function sumasDeAbonosPorDescuento(descuentoIds: readonly string[]): Promise<Map<string, SumasDeAbonos>> {
  if (descuentoIds.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({
      descuentoId: abonosYReintegros.descuentoId,
      abonado: sql<string>`coalesce(sum(${abonosYReintegros.monto}) filter (where ${abonosYReintegros.tipo} = 'abono'), 0)`,
      reintegrado: sql<string>`coalesce(sum(${abonosYReintegros.monto}) filter (where ${abonosYReintegros.tipo} = 'reintegro'), 0)`,
    })
    .from(abonosYReintegros)
    .where(and(inArray(abonosYReintegros.descuentoId, [...descuentoIds]), eq(abonosYReintegros.estado, 'vigente')))
    .groupBy(abonosYReintegros.descuentoId);
  return new Map(
    filas.map((fila) => [
      fila.descuentoId,
      { abonado: aCentavos(fila.abonado), reintegrado: aCentavos(fila.reintegrado) },
    ]),
  );
}
