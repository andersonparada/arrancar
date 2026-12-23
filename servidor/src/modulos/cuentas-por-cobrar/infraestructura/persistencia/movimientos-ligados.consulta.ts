import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CobroDeUnaNota } from '../../dominio/cobros/cobros-que-ligan.js';
import { cobros } from './cobros.tablas.js';

/**
 * Los cobros que ligan alguna de esas notas de Bancos, en una sola consulta (la transacción limita a la empresa). Los
 * ids van en un solo arreglo: un parámetro por movimiento no cabe en el protocolo pasados los 65,535.
 */
export async function cobrosDeLasNotas(movimientoIds: readonly string[]): Promise<CobroDeUnaNota[]> {
  const filas = await transaccionEnCurso()
    .select({
      movimientoId: cobros.movimientoId,
      cobroId: cobros.id,
      numeroImpreso: cobros.numeroImpreso,
      numero: cobros.numero,
      estado: cobros.estado,
    })
    .from(cobros)
    .where(
      and(eq(cobros.forma, 'nota_ligada'), sql`${cobros.movimientoId} = any(${sql.param([...movimientoIds])}::uuid[])`),
    )
    .orderBy(asc(cobros.anioDeNumero), asc(cobros.numero));
  return filas.map(({ movimientoId, numeroImpreso, numero, ...fila }) => ({
    ...fila,
    movimientoId: movimientoId!,
    numero: numeroImpreso ?? String(numero),
  }));
}

/** Las mismas condiciones por las que Ventas y cobros rechaza en el aviso anular un movimiento que generó. */
const respaldaAlgoEnPie = sql`exists (select 1 from cuentas_por_cobrar.cobros c
          where (c.movimiento_id = pedido.id or c.movimiento_de_rechazo_id = pedido.id) and c.estado <> 'anulado')
   or exists (select 1 from cuentas_por_cobrar.depositos_de_efectivo d
          where d.movimiento_id = pedido.id and d.estado = 'vigente')
   or exists (select 1 from cuentas_por_cobrar.devoluciones v
          where v.movimiento_id = pedido.id and v.estado = 'vigente')
   or pedido.id in (select movimiento_de_banco_id from cuentas_por_cobrar.depositos_de_caja_con_nota())`;

/** De esos movimientos que generó Ventas y cobros, los que respaldan un documento en pie, en una sola consulta. */
export async function movimientosDeVentasEnPie(movimientoIds: readonly string[]): Promise<string[]> {
  if (movimientoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select pedido.id::text as id from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where ${respaldaAlgoEnPie}`,
  );
  return rows.map((fila) => fila.id);
}
