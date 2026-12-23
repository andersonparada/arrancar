import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoDeUnMovimiento } from '../../dominio/pagos-que-ligan.js';
import { pagos } from './pagos.tablas.js';

/** Los pagos de esos movimientos de Bancos, en una sola consulta (la transacción en curso limita a la empresa). */
export async function pagosDeLosMovimientos(movimientoIds: readonly string[]): Promise<PagoDeUnMovimiento[]> {
  const filas = await transaccionEnCurso()
    .select({ movimientoId: pagos.movimientoId, forma: pagos.forma, estado: pagos.estado })
    .from(pagos)
    .where(inArray(pagos.movimientoId, [...movimientoIds]));
  return filas.map((fila) => ({ ...fila, movimientoId: fila.movimientoId! }));
}
