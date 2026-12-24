import { sql } from 'drizzle-orm';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { leerFilas } from './reportes.sql.js';

/**
 * Los retiros de efectivo que siguen `abierto` con fecha hasta el corte, con lo repartido a recibos y anticipos y lo entregado con
 * constancia (firma o huella). Lo repartido y lo entregado suman solo los recibos que el usuario ve (la base limita por
 * localidad y grupo); el monto del retiro es de la empresa entera. No se borra ni se anula nada: es lectura.
 */
export function retirosAbiertos({ hasta }: FiltroDeReporte): Promise<FilaDeReporte[]> {
  return leerFilas(sql`
    select concat_ws('-', rt.numero, nullif(rt.anio, 0)) as retiro, rt.fecha::text as fecha, rt.custodio, rt.monto,
      coalesce(x.repartido, 0) as repartido, coalesce(a.repartido, 0) as anticipos,
      coalesce(x.entregado, 0) + coalesce(a.entregado, 0) as entregado,
      (${hasta}::date - rt.fecha)::int as dias
    from planilla.retiros_de_efectivo rt
    left join lateral (
      select sum(pr.monto) as repartido, sum(pr.monto) filter (where pr.entregado_en is not null) as entregado
      from planilla.pagos pg join planilla.pagos_de_recibos pr on pr.pago_id = pg.id and pr.vigente
      where pg.retiro_id = rt.id and pg.estado = 'vigente'
    ) x on true
    left join lateral (
      select sum(e.monto) as repartido, sum(e.monto) filter (where e.entregado_en is not null) as entregado
      from planilla.entregas_de_anticipos e join planilla.descuentos_programados d on d.id = e.descuento_id
      where e.retiro_id = rt.id and e.vigente and not d.anulado_por_error
    ) a on true
    where rt.estado = 'abierto' and rt.fecha <= ${hasta}::date
    order by rt.fecha, rt.numero`);
}
