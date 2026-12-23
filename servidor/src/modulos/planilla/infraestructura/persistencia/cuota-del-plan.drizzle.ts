import { eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

/** El monto total repartido en los períodos mínimos del plan, hacia arriba. */
export async function cuotaDelPlanDe(descuentoId: string): Promise<number | null> {
  const { montoTotal, periodosMinimosDelPlan, id } = descuentosProgramados;
  const [fila] = await transaccionEnCurso()
    .select({ total: montoTotal, periodos: periodosMinimosDelPlan })
    .from(descuentosProgramados)
    .where(eq(id, descuentoId));
  if (!fila?.total || !fila.periodos) return null;
  return Math.ceil(aCentavos(fila.total) / fila.periodos);
}
