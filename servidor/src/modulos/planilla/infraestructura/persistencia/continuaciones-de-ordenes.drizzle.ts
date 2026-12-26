/** Las cadenas de órdenes de embargo: la que continúa a otra y lo que se puede continuar. */
import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeContinuaciones } from '../../aplicacion/puertos/puertos-de-ordenes.js';
import type { OrdenContinuable, OrdenPorContinuar } from '../../dominio/embargos/continuacion.js';

async function filas<Fila>(consulta: SQL): Promise<Fila[]> {
  return (await transaccionEnCurso().execute<Fila & Record<string, unknown>>(consulta)).rows as Fila[];
}

/** La primera de la cadena de la orden `d`. */
const primera = sql`coalesce((select o.orden_original_id from planilla.ordenes_de_embargo o where o.descuento_id = d.id), d.id)`;

/** El día en que se recibió la reducción o aclaración que terminó la orden `d`. */
const terminadaPor = sql`(select r.recibida_el::text from planilla.resoluciones_de_embargos r
  where d.estado = 'terminado' and r.id = d.resolucion_de_cierre_id and r.tipo = 'reduccion_o_aclaracion'
    and r.anulada_en is null)`;

/** Nombrada por una reducción o aclaración sin anular. */
const conReduccion = sql`exists (select 1 from planilla.resoluciones_de_embargos r
  where r.tipo = 'reduccion_o_aclaracion' and r.anulada_en is null and (r.descuento_id = d.id or exists (
    select 1 from planilla.ordenes_de_la_resolucion n where n.resolucion_id = r.id and n.descuento_id = d.id)))`;

/** La anulada o cerrada por error de registro no cuenta en la cadena: se puede volver a continuar. */
const vale = sql`x.estado <> 'anulado' and x.causa_del_cierre is distinct from 'error_de_registro'`;

/** Ninguna otra de su cadena se registró después ni sigue vigente. */
const ultimaDeSuCadena = sql`not exists (select 1 from planilla.ordenes_de_embargo o
  join planilla.descuentos_programados x on x.id = o.descuento_id
 where o.orden_original_id = ${primera} and x.id <> d.id and ${vale}
   and (x.estado = 'vigente' or (x.creado_en, x.id) > (d.creado_en, d.id)))`;

export class ContinuacionesDeOrdenesDrizzle implements ConsultasDeContinuaciones {
  async porContinuar(descuentoId: string): Promise<OrdenPorContinuar | null> {
    const [fila] = await filas<OrdenPorContinuar>(sql`
      select ${primera} as "originalId", d.trabajador_id as "trabajadorId", d.clase,
             (select p.fecha_de_notificacion::text from planilla.descuentos_programados p where p.id = ${primera})
               as "fechaDeNotificacion",
             ${terminadaPor} as "resolucionRecibidaEl"
        from planilla.descuentos_programados d
       where d.id = ${descuentoId}::uuid and ${ultimaDeSuCadena}`);
    return fila ?? null;
  }

  continuables({ trabajadorId, clase }: { trabajadorId: string; clase: string }): Promise<OrdenContinuable[]> {
    return filas<OrdenContinuable>(sql`
      select d.id as "descuentoId", d.expediente, d.fecha_de_notificacion::text as "fechaDeNotificacion",
             ${terminadaPor} as "resolucionRecibidaEl", ${terminadaPor} is not null as "puedeContinuarse"
        from planilla.descuentos_programados d
       where d.trabajador_id = ${trabajadorId}::uuid and d.clase = ${clase} and d.estado in ('vigente', 'terminado')
         and d.causa_del_cierre is distinct from 'error_de_registro'
         and ${conReduccion} and ${ultimaDeSuCadena}
       order by d.fecha_de_notificacion, d.creado_en`);
  }

  /** El día hasta el que puede fecharse el oficio de una continuación; nulo en lo demás. */
  async oficioHasta(descuentoId: string): Promise<string | null> {
    const [fila] = await filas<{ hasta: string | null }>(sql`
      select r.recibida_el::text as hasta
        from planilla.ordenes_de_embargo o
        join planilla.descuentos_programados d on d.id = o.descuento_id
        join planilla.descuentos_programados x on x.id <> d.id and (x.creado_en, x.id) < (d.creado_en, d.id)
         and (x.id = o.orden_original_id or exists (select 1 from planilla.ordenes_de_embargo y
               where y.descuento_id = x.id and y.orden_original_id = o.orden_original_id))
        join planilla.resoluciones_de_embargos r on r.id = x.resolucion_de_cierre_id
       where o.descuento_id = ${descuentoId}::uuid and o.orden_original_id is not null and ${vale}
       order by x.creado_en desc, x.id desc limit 1`);
    return fila?.hasta ?? null;
  }

  async estaEncadenada(descuentoId: string): Promise<boolean> {
    const [fila] = await filas<{ esta: boolean }>(sql`
      select exists (select 1 from planilla.ordenes_de_embargo o where o.orden_original_id is not null
        and (o.descuento_id = ${descuentoId}::uuid or o.orden_original_id = ${descuentoId}::uuid)) as esta`);
    return fila?.esta === true;
  }
}
