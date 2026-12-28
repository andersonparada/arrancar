import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { novedadesPendientes } from './novedades-de-calculo.drizzle.js';

/** A quienes les falta un asueto de la empresa en la ordinaria aprobada de ese grupo y período. */
export async function conAsuetoPorCompletar(planilla: PlanillaParaLeer): Promise<string[]> {
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select planilla.con_asueto_por_completar(${planilla.grupoDePagoId}::uuid, ${planilla.desde}::date,
                                                ${planilla.hasta}::date, ${planilla.planillaId}::uuid) as id`,
  );
  return rows.map(({ id }) => id);
}

/** A quién complementa: quien tiene novedades pendientes, el séptimo por completar o un asueto de la empresa sin pagar. */
export async function porComplementar(planilla: PlanillaParaLeer): Promise<string[]> {
  const pendientes = (await novedadesPendientes(planilla)).map((novedad) => novedad.trabajadorId);
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select planilla.con_septimo_por_completar(${planilla.grupoDePagoId}::uuid, ${planilla.desde}::date,
                                                 ${planilla.hasta}::date, ${planilla.planillaId}::uuid) as id`,
  );
  const sinAsueto = await conAsuetoPorCompletar(planilla);
  return [...new Set([...pendientes, ...rows.map(({ id }) => id), ...sinAsueto])];
}
