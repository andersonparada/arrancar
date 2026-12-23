import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AnticipoDeUnMovimiento } from '../../dominio/anticipos-que-ligan.js';

type FilaDeAnticipo = Record<string, unknown> &
  Pick<AnticipoDeUnMovimiento, 'movimientoId' | 'conciliado' | 'gastosVigentes'> &
  AnticipoDeUnMovimiento['anticipo'];

/**
 * Los anticipos cuya entrega es alguno de esos movimientos, en una sola consulta (la devolución y el reembolso no:
 * anularlos reabre el anticipo).
 */
export async function anticiposDeLosMovimientos(movimientoIds: readonly string[]): Promise<AnticipoDeUnMovimiento[]> {
  if (movimientoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<FilaDeAnticipo>(
    sql`select a.movimiento_id::text as "movimientoId", a.estado, a.numero, a.anio_de_numero as "anioDeNumero",
               m.conciliacion_id is not null as conciliado,
               (select count(*) from cuentas_por_liquidar.gastos g
                 where g.anticipo_id = a.id and g.estado = 'vigente')::int as "gastosVigentes"
          from cuentas_por_liquidar.anticipos a
          join bancos.movimientos m on m.id = a.movimiento_id
         where a.movimiento_id = any(${sql.param([...movimientoIds])}::uuid[])`,
  );
  return rows.map(({ movimientoId, conciliado, gastosVigentes, ...anticipo }) => ({
    movimientoId,
    conciliado,
    gastosVigentes,
    anticipo,
  }));
}
