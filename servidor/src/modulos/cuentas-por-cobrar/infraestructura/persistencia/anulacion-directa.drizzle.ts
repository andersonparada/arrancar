import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AnulacionDirectaDeVenta } from '../../aplicacion/puertos/puertos-de-anulacion-directa.js';
import type { ParteRevisada } from '../../dominio/devolucion-de-venta-directa.js';

/** El recibo directo nace en la misma transacción que su pago: se reconoce por su hora, su monto y sus datos. */
async function reciboDelPago(ventaId: string, pagoId: string, tomados: string[]): Promise<string | null> {
  const excluidos = tomados.length ? sql`and c.id not in ${tomados}` : sql``;
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
    select c.id from cuentas_por_cobrar.cobros c
    join cuentas_por_cobrar.pagos_de_venta p on p.venta_id = c.venta_id and p.creado_en = c.creado_en
      and p.monto = c.monto and p.referencia is not distinct from c.referencia
      and p.banco_del_cheque is not distinct from c.banco_del_cheque
    where p.id = ${pagoId} and c.venta_id = ${ventaId} and c.forma = 'directo' and c.estado = 'vigente' ${excluidos}
    order by c.id limit 1`);
  return rows[0]?.id ?? null;
}

export class AnulacionDirectaDrizzle implements AnulacionDirectaDeVenta {
  async quienesVendieronOCobraron(ventaId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(sql`
      select vendida_por as id from cuentas_por_cobrar.ventas where id = ${ventaId}
      union select creado_por from cuentas_por_cobrar.cobros where venta_id = ${ventaId} and creado_por is not null
      union select creado_por from cuentas_por_cobrar.pagos_de_venta
        where venta_id = ${ventaId} and creado_por is not null`);
    return rows.map(({ id }) => id);
  }

  async recibosDeLosPagos(ventaId: string, partes: readonly ParteRevisada[]) {
    const recibos = new Map<string, ParteRevisada>();
    for (const parte of partes) {
      const cobroId = await reciboDelPago(ventaId, parte.pagoId, [...recibos.keys()]);
      if (cobroId) recibos.set(cobroId, parte);
    }
    return recibos;
  }

  async anotarEnRecibos(recibos: ReadonlyMap<string, ParteRevisada>): Promise<void> {
    for (const [cobroId, { devueltoCon }] of recibos) {
      await transaccionEnCurso().execute(
        sql`update cuentas_por_cobrar.cobros set devuelto_con = ${devueltoCon} where id = ${cobroId}`,
      );
    }
  }
}
