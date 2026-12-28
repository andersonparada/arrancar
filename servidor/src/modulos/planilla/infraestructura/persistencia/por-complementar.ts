import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { novedadesPendientes } from './novedades-de-calculo.drizzle.js';

/** A quién complementa: quien tiene novedades pendientes o un goce «ya pagado» con el séptimo por completar. */
export async function porComplementar(planilla: PlanillaParaLeer): Promise<string[]> {
  const pendientes = (await novedadesPendientes(planilla)).map((novedad) => novedad.trabajadorId);
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select planilla.con_septimo_por_completar(${planilla.grupoDePagoId}::uuid, ${planilla.desde}::date,
                                                 ${planilla.hasta}::date, ${planilla.planillaId}::uuid) as id`,
  );
  return [...new Set([...pendientes, ...rows.map(({ id }) => id)])];
}
