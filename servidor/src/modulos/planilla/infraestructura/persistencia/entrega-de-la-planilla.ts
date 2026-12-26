import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EntregaDePlanilla } from '../../aplicacion/dto/planilla.dto.js';

/**
 * El día real en que se entregaron los pagos vigentes de la planilla: el que se escribió al pagar o, en el efectivo de
 * un retiro, el día de Guatemala en que la persona lo recibió (sin recibirlo todavía no cuenta).
 */
const DIA_DE_LA_ENTREGA = sql`coalesce(pg.fecha_de_entrega,
  case when pg.forma = 'efectivo' then (pr.entregado_en at time zone 'America/Guatemala')::date else pg.fecha end)`;

export async function entregaDeLaPlanilla(planillaId: string): Promise<EntregaDePlanilla | null> {
  const { rows } = await transaccionEnCurso().execute<{ fecha: string | null; dias: number }>(sql`
    select max(${DIA_DE_LA_ENTREGA})::text as fecha, count(distinct ${DIA_DE_LA_ENTREGA})::int as dias
      from planilla.recibos r
      join planilla.pagos_de_recibos pr on pr.recibo_id = r.id and pr.vigente
      join planilla.pagos pg on pg.id = pr.pago_id and pg.estado = 'vigente'
     where r.planilla_id = ${planillaId} and r.vigente`);
  const [entregas] = rows;
  return entregas?.fecha ? { fecha: entregas.fecha, varias: entregas.dias > 1 } : null;
}
