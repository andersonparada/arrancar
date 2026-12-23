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

/** La nota que confirmó el depósito de un turno de caja: no cambia nunca. */
const confirmoUnDeposito = sql`pedido.id in (select movimiento_de_banco_id from cuentas_por_cobrar.depositos_de_caja_con_nota())`;

/** Las demás condiciones por las que Ventas y cobros rechaza en el aviso anular un movimiento que generó. */
const respaldaAlgoEnPie = sql`exists (select 1 from cuentas_por_cobrar.cobros c
          where (c.movimiento_id = pedido.id or c.movimiento_de_rechazo_id = pedido.id) and c.estado <> 'anulado')
   or exists (select 1 from cuentas_por_cobrar.depositos_de_efectivo d
          where d.movimiento_id = pedido.id and d.estado = 'vigente')
   or exists (select 1 from cuentas_por_cobrar.devoluciones v
          where v.movimiento_id = pedido.id and v.estado = 'vigente')`;

/** Los movimientos de Ventas y cobros que no se anulan desde Bancos; cada uno sale en una sola lista. */
export interface MovimientosDeVentas {
  /** Confirmaron el depósito de una caja. */
  deCaja: string[];
  /** Los demás, que se anulan desde Ventas y cobros. */
  enPie: string[];
}

/** De esos movimientos que generó Ventas y cobros, los que respaldan un documento en pie, en una sola consulta. */
export async function movimientosDeVentasEnPie(movimientoIds: readonly string[]): Promise<MovimientosDeVentas> {
  if (movimientoIds.length === 0) return { deCaja: [], enPie: [] };
  const { rows } = await transaccionEnCurso().execute<{ id: string; deCaja: boolean }>(
    sql`select pedido.id::text as id, ${confirmoUnDeposito} as "deCaja"
          from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where ${confirmoUnDeposito} or ${respaldaAlgoEnPie}`,
  );
  return {
    deCaja: rows.filter(({ deCaja }) => deCaja).map((fila) => fila.id),
    enPie: rows.filter(({ deCaja }) => !deCaja).map((fila) => fila.id),
  };
}
