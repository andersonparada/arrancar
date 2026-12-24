import { sql } from 'drizzle-orm';
import { conAjusteEnElPeriodo, esCostoProvisional } from './ajuste-del-cierre.sql.js';
import { CON_PENDIENTE, marcaDePendiente, UNIDADES_DISTINTAS } from './cosecha-sin-parcela.sql.js';

/** Sin cosecha propia del principal hasta `hasta`. */
const SIN_COSECHA_PROPIA = sql`coalesce(co.cantidad, 0) = 0`;

/** Sin cosecha propia y sin parte de lo vendido: no le toca costo de lo vendido ni margen del período. */
const SIN_COSECHA = sql`(i.ingreso is null and ${SIN_COSECHA_PROPIA})`;

/** Sin cosecha propia y con pérdidas vigentes que cubren toda su superficie: se perdió por completo (como `hayPerdidaTotal`). */
const PERDIDA_TOTAL = sql`(${SIN_COSECHA} and round(coalesce(pp.superficie, 0), 2) >= round(a.m2, 2))`;

/** Las cifras de lo vendido salen vacías salvo que la cosecha del ciclo sin parcela impida decir que no le tocó nada. */
const SIN_CIFRAS = sql`(${SIN_COSECHA} and (${PERDIDA_TOTAL} or not ${CON_PENDIENTE}))`;

/** Una cifra de lo vendido: vacía en la parcela sin cifras, cero si las tiene y no vendió en el período. */
const deLaVenta = (expresion: string) =>
  sql`case when ${SIN_CIFRAS} then null else round(coalesce(${sql.raw(expresion)}, 0), 2)::text end`;

const COSTO_DIRECTO = sql`coalesce(d.monto, 0)`;
const COSTO_REPARTIDO = sql`coalesce(rp.monto, 0)`;
const COSTO_ACUMULADO = sql`(${COSTO_DIRECTO} + ${COSTO_REPARTIDO})`;

/** El costo acumulado menos la pérdida registrada de la parcela: la suma por ciclo es el costo conjunto del cierre. */
const COSTO_NETO = sql`(${COSTO_ACUMULADO} - coalesce(pp.monto, 0))`;

const MARCA_DE_REPARTO = sql`concat_ws('; ',
  case when not ${SIN_CIFRAS} and ${esCostoProvisional(sql`a.ciclo_id`)} then 'Costo provisional' end,
  case when i.repartido then 'Ingreso repartido por superficie' end,
  case when ${COSTO_REPARTIDO} <> 0 then 'Costo repartido por superficie' end,
  case when ${PERDIDA_TOTAL} then 'Pérdida total'
       when ${CON_PENDIENTE} then ${marcaDePendiente(sql`co.cantidad`)}
       when ${SIN_COSECHA} then 'Sin cosecha' end)`;

/** La renta que se paga con cosecha y su ajuste entran al costo del ciclo sin parcela: se reparten por superficie. */
const CON_RENTA = sql`((select count(*) from cultivos.parcelas_de_ciclos n where n.ciclo_id = a.ciclo_id) > 1
  and coalesce((select sum(k.monto) from cultivos.costos_del_ciclo k, p
                 where k.ciclo_id = a.ciclo_id and k.origen in ('renta_en_especie', 'ajuste_de_renta')
                   and k.fecha_del_hecho <= p.hasta), 0) <> 0)`;

/** Datos que no son columnas: con ellos se arman las notas y los subtotales sin otra consulta. */
const OCULTOS = sql`case when ${conAjusteEnElPeriodo(sql`a.ciclo_id`)} then 'si' end as con_ajuste,
         case when ${CON_PENDIENTE} then 'si' end as con_pendiente,
         case when ${UNIDADES_DISTINTAS} then 'si' end as unidades_distintas,
         case when ${CON_RENTA} then 'si' end as con_renta`;

const CIFRAS = sql`${deLaVenta('i.ingreso')} as ingresos, ${deLaVenta('i.costo')} as costo_vendido,
  ${deLaVenta('i.ajuste')} as ajuste_vendido, ${deLaVenta('i.deterioro')} as deterioro_vendido,
  ${deLaVenta('i.ingreso - i.costo - i.ajuste - i.deterioro')} as margen,
  round(${COSTO_DIRECTO}, 2)::text as costo_directo, round(${COSTO_REPARTIDO}, 2)::text as costo_repartido,
  round(${COSTO_ACUMULADO}, 2)::text as costo_acumulado,
  round(coalesce(pp.monto, 0), 2)::text as perdida_registrada, round(${COSTO_NETO}, 2)::text as costo_neto`;

/** Una fila por parcela del ciclo; las cifras de lo vendido y sus marcas salen de las partes del reporte. */
export const filasPorParcela = (m2PorUnidad: string) => sql`
  select ci.codigo as ciclo, pa.codigo as parcela, 0 as orden,
         round(a.m2 / ${m2PorUnidad}::numeric, 4)::text as superficie, ${CIFRAS},
         round(coalesce(co.cantidad, 0), 4)::text as cosechado,
         case when not ${CON_PENDIENTE} then round(${COSTO_NETO} / nullif(co.cantidad, 0), 2)::text end as costo_por_unidad,
         ${MARCA_DE_REPARTO} as marca, ${OCULTOS}
    from area_p a
    join cultivos.ciclos ci on ci.id = a.ciclo_id
    join parcelas.parcelas pa on pa.id = a.parcela_id
    left join venta_pp i on i.ciclo_id = a.ciclo_id and i.parcela_id = a.parcela_id
    left join cosecha_pp co on co.ciclo_id = a.ciclo_id and co.parcela_id = a.parcela_id
    left join costo_p d on d.ciclo_id = a.ciclo_id and d.parcela_id = a.parcela_id
    left join repartido_p rp on rp.ciclo_id = a.ciclo_id and rp.parcela_id = a.parcela_id
    left join perdida_pp pp on pp.ciclo_id = a.ciclo_id and pp.parcela_id = a.parcela_id
    left join pendiente_p sp on sp.ciclo_id = a.ciclo_id`;

/** Lo cosechado sin decir de qué parcela salió: va en «Sin parcela» y no se reparte. */
export const SIN_PARCELA = sql`
  select ci.codigo, 'Sin parcela', 1, null, null, null, null, null, null, null, null, null, null, null,
         round(co.cantidad, 4)::text, null, 'Lo cosechado sin parcela no se reparte', null, null,
         case when ${UNIDADES_DISTINTAS} then 'si' end, null
    from cosecha_pp co
    join cultivos.ciclos ci on ci.id = co.ciclo_id
    left join pendiente_p sp on sp.ciclo_id = co.ciclo_id
   where co.parcela_id is null`;
