import { inArray, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { pagosDeDocumentos as pagos } from './pagos-de-documentos.tablas.js';

/**
 * Los que alguna vez tuvieron un pago o una devolución, aunque esté quitado (la factura o la nota que lo originó): no
 * se eliminan, se anulan.
 */
export async function documentosConPagos(ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ documentoId: pagos.documentoId, notaId: pagos.notaId })
    .from(pagos)
    .where(or(inArray(pagos.documentoId, [...ids]), inArray(pagos.notaId, [...ids])));
  return new Set(filas.flatMap(({ documentoId, notaId }) => (notaId ? [documentoId, notaId] : [documentoId])));
}
