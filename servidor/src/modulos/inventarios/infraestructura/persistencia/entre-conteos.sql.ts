import { sql, type SQL } from 'drizzle-orm';

/**
 * Lo que pasó entre dos conteos de una bodega, por conteo cerrado y artículo (INV-MERMA §4). Lo usan el reporte «Lo que
 * faltó en los conteos» y el cálculo de la merma normal. Las columnas salen con el alias `e`.
 */

const VENTAS = sql`('salida_por_venta', 'devolucion_de_venta')`;

/** El mayor `contado_en` (lo no contado, cero a la hora del cierre) y lo que faltó (neto de sus lotes, nunca negativo) de cada artículo contado. */
const lineas = (conteos: SQL) => sql`
  select c.id as conteo_id, c.bodega_id, c.numero, c.fecha, c.cerrado_en, l.articulo_id,
         greatest(sum(l.existencia_al_cerrar - coalesce(l.contado, 0)), 0) as falto,
         coalesce(max(l.contado_en), c.cerrado_en) as hasta
    from inventarios.conteos c
    join inventarios.lineas_de_conteo l on l.conteo_id = c.id and l.empresa_id = c.empresa_id
   where c.estado = 'cerrado' and ${conteos}
   group by c.id, l.articulo_id`;

/**
 * El último conteo cerrado anterior de la misma bodega que tenga línea del artículo y cuyo ajuste esté aprobado o no
 * exista: si se rechazó o anuló, la existencia nunca se corrigió y el faltante viene desde antes.
 */
const CONTEO_ANTERIOR = sql`
  select p.id, p.numero, p.fecha, coalesce(max(pl.contado_en), p.cerrado_en) as desde, coalesce(aj.aprobado_en, p.cerrado_en) as asentado_en
    from inventarios.conteos p
    join inventarios.lineas_de_conteo pl
      on pl.conteo_id = p.id and pl.empresa_id = p.empresa_id and pl.articulo_id = x.articulo_id
    left join inventarios.ajustes aj on aj.conteo_id = p.id and aj.empresa_id = p.empresa_id
   where p.bodega_id = x.bodega_id and p.estado = 'cerrado' and p.cerrado_en < x.cerrado_en
     and (aj.id is null or aj.estado = 'aprobado')
   group by p.id, aj.aprobado_en
   order by p.cerrado_en desc
   limit 1`;

/**
 * Lo vendido (salidas por venta menos devoluciones) registrado entre los dos conteos, menos lo de antes que se anuló
 * después de asentado el anterior. `vigencia` limita las ventas a las fechas que cubre el dictamen.
 */
const vendido = (vigencia: SQL) => sql`greatest(
  coalesce((select -sum(m.cantidad) from inventarios.movimientos m
      join inventarios.documentos d on d.id = m.documento_id and d.empresa_id = m.empresa_id
     where m.bodega_id = x.bodega_id and m.articulo_id = x.articulo_id and m.vigente and d.clase in ${VENTAS}
       and m.creado_en > ant.desde and m.creado_en <= x.hasta ${vigencia}), 0)
  + coalesce((select sum(m.cantidad) from inventarios.movimientos m
      join inventarios.documentos d on d.id = m.documento_id and d.empresa_id = m.empresa_id
     where m.bodega_id = x.bodega_id and m.articulo_id = x.articulo_id and not m.vigente and d.clase in ${VENTAS}
       and m.creado_en <= ant.desde and d.anulado_en > ant.asentado_en), 0), 0)`;

export interface OpcionesEntreConteos {
  /** Filtro sobre `c` (`inventarios.conteos`). */
  conteos: SQL;
  /** Un `left join lateral` con alias `mg` (y sus columnas `vale_desde` y `vale_hasta`), o nada. */
  margen?: SQL;
  /** Las columnas de `mg` que se devuelven. */
  columnasDelMargen?: SQL;
}

export function consultaEntreConteos({ conteos, margen, columnasDelMargen }: OpcionesEntreConteos): SQL {
  const vigencia = margen ? sql`and m.fecha between mg.vale_desde and mg.vale_hasta` : sql``;
  return sql`
    select x.conteo_id, x.bodega_id, x.numero, x.fecha::text as fecha, x.articulo_id, x.falto, x.hasta,
           ant.id as anterior_id, ant.numero as anterior_numero, ant.fecha::text as anterior_fecha, ant.desde,
           case when ant.id is null then 0 else ${vendido(vigencia)} end as vendido
           ${columnasDelMargen ?? sql``}
      from (${lineas(conteos)}) x
      left join lateral (${CONTEO_ANTERIOR}) ant on true
      ${margen ?? sql``}`;
}
