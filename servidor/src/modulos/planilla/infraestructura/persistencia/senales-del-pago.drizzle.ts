import { sql, type SQL } from 'drizzle-orm';
import {
  contrasenaPuestaPorOtroAntes,
  ultimoCambioDeContrasenaAntes,
} from '../../../core/identidad/infraestructura/persistencia/contrasena-puesta-por-otro.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AutorizacionDelPago,
  LectorDeSenalesDelPago,
  SenalesDelPago,
} from '../../aplicacion/puertos/puertos-de-senales-del-pago.js';

type Fila<Datos> = Datos & Record<string, unknown>;

const nombreDe = (usuarioId: SQL): SQL =>
  sql`(select nullif(trim(n.nombres || ' ' || n.apellidos), '') from core.usuarios n where n.id = ${usuarioId})`;

/** Las liberaciones con las que salió el pago. */
const liberaciones = (pagoId: string): SQL => sql`
  select distinct 'liberacion' as por, a.resuelta_por, a.resuelta_en
    from planilla.renglones_de_pago_de_retencion r
    join planilla.autorizaciones_de_embargos a on a.id = r.autorizacion_id
   where r.pago_id = ${pagoId}`;

/** El último cambio de a quién se entrega, autorizado antes del pago, que dejó lo que el pago dice. */
const cambioDeEntrega = (pagoId: string): SQL => sql`
  select 'cambio_de_entrega' as por, c.resuelta_por, c.resuelta_en
    from planilla.pagos_de_retenciones g
   cross join lateral (
     select a.resuelta_por, a.resuelta_en from planilla.autorizaciones_de_embargos a
      where a.descuento_id = g.descuento_id and a.tipo = 'cambiar_entrega' and a.estado = 'autorizada'
        and a.resuelta_en <= g.creado_en
        and coalesce(a.cambio -> 'nuevo' ->> 'entrega_ordenada', g.entrega) = g.entrega
        and coalesce(a.cambio -> 'nuevo' ->> 'receptor_ordenado', g.receptor) = g.receptor
        and a.cambio -> 'nuevo' ->> 'cuenta_de_entrega' is not distinct from
            case when a.cambio -> 'nuevo' ? 'cuenta_de_entrega' then g.cuenta_de_entrega end
      order by a.resuelta_en desc limit 1) c
   where g.id = ${pagoId}`;

async function autorizacionesDe(pagoId: string): Promise<AutorizacionDelPago[]> {
  const { rows } = await transaccionEnCurso().execute<Fila<AutorizacionDelPago>>(sql`
    select x.por, ${nombreDe(sql`x.resuelta_por`)} as nombre,
           (u.creado_en at time zone 'America/Guatemala')::date::text as "usuarioDesde",
           to_char(x.resuelta_en at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "autorizadaEl",
           ${ultimoCambioDeContrasenaAntes(sql`x.resuelta_por`, sql`x.resuelta_en`)} as "ultimoCambioDeContrasena",
           ${contrasenaPuestaPorOtroAntes(sql`x.resuelta_por`, sql`x.resuelta_en`)} as "contrasenaPuestaPorOtro"
      from (${liberaciones(pagoId)} union all ${cambioDeEntrega(pagoId)}) x
      left join core.usuarios u on u.id = x.resuelta_por
     order by x.resuelta_en, x.por`);
  return rows;
}

export class SenalesDelPagoDrizzle implements LectorDeSenalesDelPago {
  async de(pagoId: string): Promise<SenalesDelPago> {
    const { rows } = await transaccionEnCurso().execute<Fila<Omit<SenalesDelPago, 'autorizaciones'>>>(sql`
      select ${nombreDe(sql`d.creado_por`)} as "registroLaOrden", ${nombreDe(sql`g.creado_por`)} as "pagadoPor"
        from planilla.pagos_de_retenciones g
        join planilla.descuentos_programados d on d.id = g.descuento_id
       where g.id = ${pagoId}`);
    return { ...rows[0]!, autorizaciones: await autorizacionesDe(pagoId) };
  }
}
