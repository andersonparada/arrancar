import { sql } from 'drizzle-orm';
import type { ConsultasDeFacturasParaReportes } from '../../../aplicacion/puertos/puertos-de-reportes-de-facturas.js';
import type { AnulacionLeida, CertificacionLeida } from '../../../dominio/reportes-de-ventas/filas-de-facturas.js';
import { centavos, diaDeGuatemala, filasDe, nombreDeUsuario, numeroDe, siFiltra } from './comunes.sql.js';

/** El número de la venta, como en la bandeja: el de su factura ya va en su propia columna. */
const NUMERO_DE_VENTA = numeroDe('v');

/** De qué venta es cada solicitud: la de la factura, la de la devolución o la de la nota de débito o rebaja. */
const VENTA_DE_LA_SOLICITUD = sql`case s.recurso_dueno
  when 'cuentas-por-cobrar.ventas' then s.documento_dueno_id
  when 'cuentas-por-cobrar.devoluciones-de-venta' then
    (select t.venta_id from cuentas_por_cobrar.tramites_fel t where t.id = s.documento_dueno_id)
  when 'cuentas-por-cobrar.notas-de-venta' then
    (select n.venta_id from cuentas_por_cobrar.notas_de_venta n where n.id = s.documento_dueno_id)
end`;

const DOCUMENTO = sql`case s.recurso_dueno when 'cuentas-por-cobrar.ventas' then 'Factura'
  when 'cuentas-por-cobrar.devoluciones-de-venta' then 'Nota de devolución' else 'Nota de débito o rebaja' end`;

const ESTADO_DE_LA_CERTIFICADA = sql`case when s.anulado_en is not null or exists (
    select 1 from facturacion_fel.solicitudes a
     where a.solicitud_anulada_id = s.id and a.operacion = 'anular' and a.certificado_en is not null) then 'Anulada'
  when s.sustituida_en is not null then 'Sustituida'
  when s.aceptacion = 'rechazada' then 'Rechazada por la SAT' else 'Vigente' end`;

/** La fecha es la del certificador; la del simulador es inventada, y entonces vale la de cuando se registró aquí. */
const CERTIFICADA_EN = sql`case when s.certificado_en > s.creado_en - interval '1 day' then s.certificado_en
  else coalesce(s.entregada_al_dueno_en, s.creado_en) end`;

/** El día de Guatemala de la certificación. */
const DIA_DE_CERTIFICACION = sql`((${CERTIFICADA_EN}) at time zone 'America/Guatemala')::date`;

const certificaciones: ConsultasDeFacturasParaReportes['certificaciones'] = async ({ desde, hasta, ...filtro }) =>
  filasDe<CertificacionLeida & Record<string, unknown>>(sql`
    select ${DIA_DE_CERTIFICACION}::text as "certificadaEl", v.fecha::text as "fechaDeLaVenta",
           extract(epoch from (${CERTIFICADA_EN}) - v.creado_en)::int as segundos, ${DOCUMENTO} as documento,
           s.serie || '-' || s.numero as factura, ${NUMERO_DE_VENTA} as venta, c.nombre as caja,
           s.solicitada_por as "usuarioId", ${nombreDeUsuario('s.solicitada_por')} as usuario,
           ${ESTADO_DE_LA_CERTIFICADA} as estado
      from facturacion_fel.solicitudes s
      join cuentas_por_cobrar.ventas v on v.id = ${VENTA_DE_LA_SOLICITUD}
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
     where s.operacion = 'emitir' and s.clase = 'documento' and s.certificado_en is not null
       and ${DIA_DE_CERTIFICACION} between ${desde}::date and ${hasta}::date
       ${siFiltra('v.caja_id', filtro.cajaId)} ${siFiltra('s.solicitada_por', filtro.usuarioId)}
     order by ${CERTIFICADA_EN}`);

/** Lo pedido al certificador y, además, lo anulado antes de que su factura saliera. */
const ANULACIONES = sql`
  select t.venta_id, t.creado_en as pedida_en, t.creado_por as pidio, t.motivo, t.estado,
         t.autorizacion_id
    from cuentas_por_cobrar.tramites_fel t where t.clase = 'anular_venta'
  union all
  select v.id, v.anulado_en, v.anulado_por, v.motivo_de_anulacion, 'sin_certificar',
         v.autorizacion_de_anulacion_id
    from cuentas_por_cobrar.ventas v
   where v.estado = 'anulada' and v.clase_de_receptor is not null and v.certificacion_id is null`;

const anulaciones: ConsultasDeFacturasParaReportes['anulaciones'] = async ({ desde, hasta, ...filtro }) => {
  const deQuien = filtro.usuarioId
    ? sql`and (a.pidio = ${filtro.usuarioId} or v.vendida_por = ${filtro.usuarioId})`
    : sql``;
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${diaDeGuatemala('a.pedida_en')}::text as "pedidaEl", to_json(a.pedida_en)#>>'{}' as "pedidaEn",
           v.fecha::text as "fechaDeLaVenta", extract(epoch from a.pedida_en - v.creado_en)::int as segundos,
           ${NUMERO_DE_VENTA} as venta, f.serie || '-' || f.numero as factura, c.id as "cajaId", c.nombre as caja,
           ${nombreDeUsuario('v.vendida_por')} as vendio, a.pidio as "usuarioId",
           ${nombreDeUsuario('a.pidio')} as usuario, ${nombreDeUsuario('q.autorizadora')} as autorizo,
           q.autorizadora = a.pidio as autoaprobada, a.estado, a.motivo, v.total::text as total
      from (${ANULACIONES}) a
      join cuentas_por_cobrar.ventas v on v.id = a.venta_id
      join cuentas_por_cobrar.cajas c on c.id = v.caja_id
      left join cuentas_por_cobrar.certificaciones_fel f on f.id = v.certificacion_id
      left join lateral (select cuentas_por_cobrar.autorizadora_de_operacion(a.autorizacion_id)
        as autorizadora) q on true
     where ${diaDeGuatemala('a.pedida_en')} between ${desde}::date and ${hasta}::date
       ${siFiltra('v.caja_id', filtro.cajaId)} ${deQuien}
     order by a.pedida_en`);
  return filas.map(({ total, ...fila }) => ({
    ...(fila as unknown as AnulacionLeida),
    totalCentavos: centavos(total),
  }));
};

export const consultasDeFacturasParaReportes = (): ConsultasDeFacturasParaReportes => ({
  certificaciones,
  anulaciones,
});
