import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CobroDeUnaNota } from '../../dominio/cobros/cobros-que-ligan.js';
import { cobros } from './cobros.tablas.js';

/** Los cobros que ligan alguna de esas notas de Bancos, en una sola consulta (la transacción limita a la empresa). */
export async function cobrosDeLasNotas(movimientoIds: readonly string[]): Promise<CobroDeUnaNota[]> {
  const filas = await transaccionEnCurso()
    .select({ movimientoId: cobros.movimientoId, estado: cobros.estado })
    .from(cobros)
    .where(and(eq(cobros.forma, 'nota_ligada'), inArray(cobros.movimientoId, [...movimientoIds])));
  return filas.map((fila) => ({ ...fila, movimientoId: fila.movimientoId! }));
}
