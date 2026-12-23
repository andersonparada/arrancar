import { sql } from 'drizzle-orm';
import type { ContinuidadLeida, DocumentoPorRevisarLeido } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import { diaDeGuatemala, filasDe } from './comunes.sql.js';

/** Las entradas de auditoría de la numeración `n` en la empresa de la transacción. */
const DE_LA_NUMERACION = sql`core.auditoria a
  where a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    and a.recurso = 'cuentas-por-cobrar.numeraciones' and a.registro_id = n.id::text`;

/** El prefijo de la numeración que la auditoría de reemplazo apunta con esa llave. */
const vecina = (llave: 'reemplazaA' | 'reemplazadaPor') => sql`(
  select o.prefijo from cuentas_por_cobrar.numeraciones_de_control o
   where o.id::text = (select a.anterior->>${sql.raw(`'${llave}'`)} from ${DE_LA_NUMERACION}
                        and a.anterior ? ${sql.raw(`'${llave}'`)} limit 1))`;

const NUMERO_INICIAL = sql`(
  select (a.anterior->>'proximoDespues')::integer from ${DE_LA_NUMERACION} and a.accion = 'ajustar'
     and (x.anio = 0 or extract(year from ${diaDeGuatemala('a.creado_en')}) = x.anio)
   order by a.creado_en desc limit 1)`;

/**
 * La continuidad de cada numeración en un año (y en la serie sin reinicio): la función de la base la da completa aunque
 * quien pide no vea todas las cajas (SEG-NC4 a). La numeración de una caja pide el acceso a esa caja (§25.10).
 */
export function continuidad(anio: number): Promise<ContinuidadLeida[]> {
  return filasDe<Record<string, unknown>>(sql`
    select n.nombre as numeracion, n.prefijo, x.anio, r.primero, r.ultimo, r.emitidos, r.vigentes, r.anulados,
           r.cantidad_de_faltantes as faltantes, r.faltantes as "numerosFaltantes",
           ${NUMERO_INICIAL} as "numeroInicial", ${vecina('reemplazaA')} as "reemplazaA",
           ${vecina('reemplazadaPor')} as "reemplazadaPor"
      from cuentas_por_cobrar.numeraciones_de_control n
     cross join (values (${anio}::integer), (0)) x(anio)
     cross join lateral cuentas_por_cobrar.continuidad_de_numeracion(n.id, x.anio) r
     where r.emitidos > 0
       and (n.caja_id is null or exists (select 1 from cuentas_por_cobrar.cajas c where c.id = n.caja_id))
     order by n.nombre, n.prefijo, x.anio`) as unknown as Promise<ContinuidadLeida[]>;
}

const documentosDe = (tabla: 'ventas' | 'cobros', anio: number) => sql`
  select numeracion_id, anio_de_numero, numero, numero_impreso, fecha, creado_en
    from ${sql.raw(`cuentas_por_cobrar.${tabla}`)}
   where numeracion_id is not null and anio_de_numero in (${anio}, 0)`;

/**
 * Los documentos con fecha anterior a la de un número menor (una venta retrofechada) y los registrados después de
 * cerrado el año de su número. Solo los que ve quien pide.
 */
export function documentosPorRevisar(anio: number): Promise<DocumentoPorRevisarLeido[]> {
  const registrado = diaDeGuatemala('d.creado_en');
  return filasDe<Record<string, unknown>>(sql`
    with d as (${documentosDe('ventas', anio)} union all ${documentosDe('cobros', anio)}),
    marcados as (
      select d.numeracion_id, d.numero, d.numero_impreso, d.fecha, ${registrado} as registrado,
             coalesce(d.fecha < max(d.fecha) over (partition by d.numeracion_id, d.anio_de_numero
               order by d.numero rows between unbounded preceding and 1 preceding), false) as anterior,
             d.anio_de_numero > 0 and extract(year from ${registrado}) > d.anio_de_numero as tarde
        from d)
    select n.nombre as numeracion, coalesce(m.numero_impreso, m.numero::text) as numero, m.fecha::text as fecha,
           m.registrado::text as "registradoEl", m.anterior as "fechaAnteriorAlPrevio", m.tarde as "despuesDelCierre"
      from marcados m join cuentas_por_cobrar.numeraciones_de_control n on n.id = m.numeracion_id
     where m.anterior or m.tarde
     order by n.nombre, m.numero`) as unknown as Promise<DocumentoPorRevisarLeido[]>;
}
