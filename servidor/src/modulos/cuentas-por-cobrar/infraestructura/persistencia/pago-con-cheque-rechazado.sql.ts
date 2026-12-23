import { sql, type SQL } from 'drizzle-orm';

/** La forma de comparar número y banco del cheque: sin espacios sobrantes ni mayúsculas (como en el dominio). */
const igualados = (columna: string): SQL => sql.raw(`lower(btrim(regexp_replace(${columna}, '\\s+', ' ', 'g')))`);

/**
 * Si el cheque de un pago de una venta fue rechazado: ese dinero nunca entró, así que el pago no se devuelve, no pierde
 * vigencia ni cuenta como pagado. El recibo de caja apunta a su pago; el directo no, y se reconoce por el número y el
 * banco del cheque dentro de la venta. La tabla de pagos se nombra con su alias, porque Drizzle no califica las
 * columnas dentro de una subconsulta.
 */
export const conChequeRechazado = (pago: 'pagos_de_venta' | 'p'): SQL => sql`exists (
  select 1 from cuentas_por_cobrar.cobros r
  where r.venta_id = ${sql.raw(pago)}.venta_id and r.estado = 'rechazado'
    and (r.pago_de_venta_id = ${sql.raw(pago)}.id or (r.forma = 'directo'
      and ${igualados('r.referencia')} = ${igualados(`${pago}.referencia`)}
      and ${igualados('r.banco_del_cheque')} = ${igualados(`${pago}.banco_del_cheque`)})))`;
