import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptos } from './conceptos.tablas.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { condiciones } from './condiciones.tablas.js';

export type FilaDeCondicion = typeof condiciones.$inferSelect;

/** Todas las condiciones de cada relación, de la más antigua a la más reciente. */
export async function condicionesDeLasRelaciones(relacionIds: string[]): Promise<Map<string, FilaDeCondicion[]>> {
  const porRelacion = new Map<string, FilaDeCondicion[]>();
  if (relacionIds.length === 0) return porRelacion;
  const filas = await transaccionEnCurso()
    .select()
    .from(condiciones)
    .where(inArray(condiciones.relacionId, relacionIds))
    .orderBy(asc(condiciones.vigenteDesde), asc(condiciones.id));
  for (const fila of filas) porRelacion.set(fila.relacionId, [...(porRelacion.get(fila.relacionId) ?? []), fila]);
  return porRelacion;
}

/** Cuáles de las condiciones tienen asignado un concepto de Aguinaldo o Bono 14 (pago fijo, sin período de prestación). */
export async function condicionesConPrestacionFija(condicionIds: string[]): Promise<Set<string>> {
  if (condicionIds.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ condicionId: conceptosDeCondicion.condicionId })
    .from(conceptosDeCondicion)
    .innerJoin(conceptos, eq(conceptos.id, conceptosDeCondicion.conceptoId))
    .where(
      and(
        inArray(conceptosDeCondicion.condicionId, condicionIds),
        inArray(conceptos.naturaleza, ['aguinaldo', 'bono_14']),
      ),
    );
  return new Set(filas.map(({ condicionId }) => condicionId));
}

/** Cuáles de las condiciones tienen asignado el concepto ISR. */
export async function condicionesConConceptoIsr(condicionIds: string[]): Promise<Set<string>> {
  if (condicionIds.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ condicionId: conceptosDeCondicion.condicionId })
    .from(conceptosDeCondicion)
    .innerJoin(conceptos, eq(conceptos.id, conceptosDeCondicion.conceptoId))
    .where(and(inArray(conceptosDeCondicion.condicionId, condicionIds), eq(conceptos.claveDeSistema, 'isr')));
  return new Set(filas.map(({ condicionId }) => condicionId));
}
