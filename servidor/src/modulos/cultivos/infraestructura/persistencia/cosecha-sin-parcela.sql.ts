import { sql, type SQL } from 'drizzle-orm';

/**
 * El ciclo con una sola parcela: lo que no trae parcela se lee como de ella, igual que en la renta, sin cambiar el
 * registro (`diseno-cultivos.md`, CU-7h).
 */
export const UNICA_PARCELA = sql`unica_p as (
  select ciclo_id, min(parcela_id::text)::uuid as parcela_id from cultivos.parcelas_de_ciclos
   group by 1 having count(*) = 1)`;

/**
 * De cada ciclo, el principal cosechado dentro del corte del reporte y la parte que no dice de qué parcela salió, con
 * las unidades distintas en que se cosechó. `corte` es la condición de fechas sobre `c` (la cosecha) y `p` (el período).
 */
export const pendienteDeParcela = (corte: SQL) => sql`pendiente_p as (
  select c.ciclo_id, sum(rc.cantidad) as total,
         coalesce(sum(rc.cantidad) filter (where c.parcela_id is null and un.ciclo_id is null), 0) as sin_parcela,
         count(distinct a.unidad_base_id) as unidades, min(u.simbolo) as unidad
    from cultivos.renglones_de_cosecha rc
    join cultivos.cosechas c on c.id = rc.cosecha_id
    left join unica_p un on un.ciclo_id = c.ciclo_id
    left join inventarios.articulos a on a.id = rc.articulo_id
    left join inventarios.unidades u on u.id = a.unidad_base_id, p
   where c.estado = 'vigente' and rc.papel = 'principal' and ${corte}
   group by 1)`;

/** Si parte del principal del ciclo no dice de qué parcela salió (alias `sp` de `pendiente_p`). */
export const CON_PENDIENTE = sql`(coalesce(sp.sin_parcela, 0) > 0)`;

export const UNIDADES_DISTINTAS = sql`(coalesce(sp.unidades, 0) > 1)`;

/**
 * La marca de la parcela de un ciclo con cosecha sin parcela, con la cantidad que falta; con unidades distintas va sin
 * cantidad. `propia` es lo cosechado y anotado en la parcela.
 */
export const marcaDePendiente = (propia: SQL) => sql`(
  case when coalesce(${propia}, 0) > 0 then 'Parte de la cosecha sin parcela' else 'Cosecha sin parcela' end
  || case when ${UNIDADES_DISTINTAS} then ''
          else concat(' (', trim_scale(sp.sin_parcela), ' de ', trim_scale(sp.total), ' ' || sp.unidad, ')') end)`;
