import { sql } from 'drizzle-orm';
import type { FacturaDelDiaLeida } from '../../../dominio/reportes-de-ventas/pendientes-de-factura/tipos.js';
import { centavos, filasDe } from './comunes.sql.js';

const inicioDelMes = (dia: string) => `${dia.slice(0, 7)}-01`;

const DE_HOY = sql`case when v.fecha_de_anulacion is null then v.total - coalesce((select sum(dv.total)
  from cuentas_por_cobrar.devoluciones_de_venta dv where dv.venta_id = v.id and dv.estado = 'vigente'), 0) else 0 end`;

export async function facturasDelDia(hasta: string): Promise<FacturaDelDiaLeida[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select concat_ws('-', nullif(d.serie, ''), d.numero) as factura, r.dia_de_las_ventas::text as desde,
           r.ultimo_dia_de_las_ventas::text as hasta, r.total::text as total,
           r.motivo_de_la_factura_del_dia as motivo, sum(rv.monto)::text as ligado, sum(${DE_HOY})::text as hoy
      from cuentas_por_cobrar.regularizaciones r
      join libro_de_ventas.documentos d on d.id = r.documento_de_libro_id
      join cuentas_por_cobrar.regularizacion_ventas rv on rv.regularizacion_id = r.id
      join cuentas_por_cobrar.ventas v on v.id = rv.venta_id
     where r.estado = 'vigente' and r.dia_de_las_ventas between ${inicioDelMes(hasta)}::date and ${hasta}::date
     group by r.id, d.id
     order by r.dia_de_las_ventas, d.numero`);
  return filas.map(
    ({ total, ligado, hoy, ...fila }) =>
      ({
        ...fila,
        totalCentavos: centavos(total),
        ligadoCentavos: centavos(ligado),
        hoyCentavos: centavos(hoy),
      }) as unknown as FacturaDelDiaLeida,
  );
}

/** La entrega de la venta que se certificó con ese documento; nula si no se conoce. */
const ENTREGA_DEL_DOCUMENTO = sql`(select min(v.fecha_de_entrega) from cuentas_por_cobrar.certificaciones_fel f
  join cuentas_por_cobrar.ventas v on v.certificacion_id = f.id where f.documento_de_libro_id = d.id)`;

/**
 * Los documentos con mes del impuesto en ese mes que no juntan ventas ya anotadas. Con el corte en fin de mes cuentan
 * todos, aunque se emitieran después; a medio mes, por el día de la entrega o, sin él, el de emisión.
 */
const documentosDelMes = (hasta: string) => {
  const mes = sql`${inicioDelMes(hasta)}::date`;
  return sql`select sum(case when d.tipo in ('nota_de_credito', 'nota_de_abono') then -d.total else d.total end)
    from libro_de_ventas.documentos d
   where d.estado = 'vigente' and d.tipo <> 'recibo' and not d.liga_ventas and d.periodo = ${mes}
     and (${hasta}::date = (${mes} + interval '1 month - 1 day')::date
       or coalesce(${ENTREGA_DEL_DOCUMENTO}, d.fecha_emision) <= ${hasta}::date)`;
};

/**
 * Lo facturado en el Libro por las ventas del mes: sus documentos, más lo
 * que las facturas ligadas cubren de las ventas del mes (la del día puede ser del mes siguiente).
 */
export async function facturadoDelMes(hasta: string): Promise<number> {
  const mes = sql`${inicioDelMes(hasta)}::date`;
  const [fila] = await filasDe<{ total: string }>(sql`
    select (
      coalesce((${documentosDelMes(hasta)}), 0)
      + coalesce((select sum(r.total) from cuentas_por_cobrar.regularizaciones r
       where r.estado = 'vigente' and r.documento_de_libro_id is not null
         and r.dia_de_las_ventas between ${mes} and ${hasta}::date), 0)
      + coalesce((select sum(rv.monto) from cuentas_por_cobrar.regularizacion_ventas rv
        join cuentas_por_cobrar.regularizaciones r on r.id = rv.regularizacion_id
        join cuentas_por_cobrar.ventas v on v.id = rv.venta_id
       where r.estado = 'vigente' and r.documento_de_libro_id is not null and r.dia_de_las_ventas is null
         and v.fecha_de_entrega between ${mes} and ${hasta}::date), 0)
    )::numeric(14, 2)::text as total`);
  return centavos(fila!.total);
}
