import { and, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { costosDelCiclo, ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';
import { renglonesDePresupuesto } from './presupuesto.tablas.js';

/** Lo que los ciclos del usuario llevan gastado contra su presupuesto, en porcentaje (`null` sin presupuesto). */
export async function porcentajesDelPresupuesto(cicloIds: string[]): Promise<Map<string, string | null>> {
  const bd = transaccionEnCurso();
  const costos = await bd
    .select({ cicloId: costosDelCiclo.cicloId, total: sql<string>`sum(${costosDelCiclo.monto})` })
    .from(costosDelCiclo)
    .where(and(inArray(costosDelCiclo.cicloId, cicloIds), inArray(costosDelCiclo.origen, [...ORIGENES_DE_CARGO])))
    .groupBy(costosDelCiclo.cicloId);
  const presupuestos = await bd
    .select({ cicloId: renglonesDePresupuesto.cicloId, total: sql<string>`sum(${renglonesDePresupuesto.monto})` })
    .from(renglonesDePresupuesto)
    .where(inArray(renglonesDePresupuesto.cicloId, cicloIds))
    .groupBy(renglonesDePresupuesto.cicloId);
  const gastado = new Map(costos.map((fila) => [fila.cicloId, aCentavos(fila.total)]));
  return new Map(
    presupuestos.map((fila) => {
      const presupuesto = aCentavos(fila.total);
      const real = gastado.get(fila.cicloId) ?? 0;
      return [fila.cicloId, presupuesto > 0 ? ((real * 100) / presupuesto).toFixed(2) : null];
    }),
  );
}
