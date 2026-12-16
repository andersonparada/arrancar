import { and, eq, inArray, ne } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { recibos } from './recibos.tablas.js';

/** Las relaciones del rango que ya tienen finiquito vigente en otra planilla (no se liquidan dos veces). */
export async function yaLiquidadas(planilla: PlanillaParaLeer, relacionIds: string[]): Promise<Set<string>> {
  if (relacionIds.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ relacionId: recibos.relacionId })
    .from(recibos)
    .where(
      and(
        eq(recibos.tipoDePlanilla, 'finiquito'),
        eq(recibos.vigente, true),
        inArray(recibos.relacionId, relacionIds),
        ne(recibos.planillaId, planilla.planillaId),
      ),
    );
  return new Set(filas.map(({ relacionId }) => relacionId));
}
