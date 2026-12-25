import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CasoDeOrigen } from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';

const esDeUnRetiro = (estado: SQL) => sql`exists (select 1 from planilla.retiros_de_efectivo r
          where (r.movimiento_id = pedido.id or r.movimiento_de_deposito_id = pedido.id) and r.estado = ${estado})`;

/** Lo que Planilla anula por su módulo: el pago vigente (de salarios o de retenciones), el retiro abierto, el IGSS y el ISR. */
const seAnulaDesdePlanilla = sql`exists (select 1 from planilla.pagos p
          where p.movimiento_id = pedido.id and p.estado = 'vigente')
   or planilla.respalda_pago_de_retencion(pedido.id)
   or ${esDeUnRetiro(sql`'abierto'`)}
   or exists (select 1 from planilla.declaraciones_de_igss i
          where i.pago_movimiento_id = pedido.id and i.estado = 'pagada')
   or exists (select 1 from planilla.pagos_de_isr_retenido s
          where s.movimiento_id = pedido.id and s.estado = 'vigente')`;

/** Anticipos, abonos y reintegros: según su situación Planilla los anula o no, y Bancos no la dice. */
const seRevisaEnPlanilla = sql`exists (select 1 from planilla.descuentos_del_movimiento(pedido.id) d
          where d.estado <> 'anulado')
   or planilla.respalda_abono_o_reintegro(pedido.id)`;

/** Un movimiento de Planilla que respalda un documento en pie; sin `caso`, se anula desde Planilla. */
export interface MovimientoDePlanillaEnPie {
  id: string;
  caso: Extract<CasoDeOrigen, 'retiro_de_planilla_liquidado' | 'revisar_en_planilla'> | null;
}

const casoDelMovimiento = sql`case when ${esDeUnRetiro(sql`'liquidado'`)} then 'retiro_de_planilla_liquidado'
           when ${seRevisaEnPlanilla} then 'revisar_en_planilla' end`;

/**
 * De esos movimientos que generó Planilla, los que respaldan un documento en pie, en una sola consulta (la transacción
 * limita a la empresa; descuentos, abonos y reintegros se leen con sus funciones, sin el alcance de quien mira). Son las
 * mismas condiciones por las que Planilla rechaza anularlos en el aviso.
 */
export async function movimientosDePlanillaEnPie(
  movimientoIds: readonly string[],
): Promise<MovimientoDePlanillaEnPie[]> {
  if (movimientoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<MovimientoDePlanillaEnPie & Record<string, unknown>>(
    sql`select pedido.id::text as id, ${casoDelMovimiento} as caso
          from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where ${seAnulaDesdePlanilla} or ${esDeUnRetiro(sql`'liquidado'`)} or ${seRevisaEnPlanilla}`,
  );
  return rows;
}
