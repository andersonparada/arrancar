import { sql, type SQL } from 'drizzle-orm';

export const origenDeLoDevueltoSql = (documentoId: string): SQL => sql`
  select c.id as "cobroId", coalesce(c.numero_impreso, c.numero::text) as recibo, c.referencia as cheque,
    l.devolucion_id as "devolucionId"
  from cuentas_por_cobrar.documentos d
  join cuentas_por_cobrar.devoluciones_de_saldo l on l.id = d.devolucion_de_saldo_id
  join cuentas_por_cobrar.cobros c on c.id = l.cobro_id
  where d.id = ${documentoId}`;
