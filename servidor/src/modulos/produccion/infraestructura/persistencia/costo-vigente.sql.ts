import { sql } from 'drizzle-orm';

/**
 * Lo que cambió el costo de lo que ya entró del producto `p` (`produccion.productos_de_orden`): los movimientos de valor
 * vigentes sobre su entrada y lo que entró o salió por una corrección de peso (en el día de los valores).
 */
export const PUESTO_AL_DIA = sql`coalesce((select sum(m.costo_total + m.monto_a_resultados)
    from inventarios.movimientos m
   where m.movimiento_de_origen_id = p.movimiento_id and m.vigente
     and (m.tipo = 'valor' or (m.orden_del_dia = 1 and m.tipo in ('entrada', 'salida')))), 0)`;

/** La columna de la última corrección aprobada del producto `p`; nula si nunca se corrigió. */
const deLaUltimaCorreccion = (columna: 'cantidad_correcta' | 'valor_de_reparto_nuevo') =>
  sql`(select pc.${sql.raw(columna)} from produccion.productos_de_correccion pc
        join produccion.correcciones_de_peso c on c.id = pc.correccion_id
       where pc.producto_de_orden_id = p.id and c.estado = 'aprobada'
       order by c.resuelta_en desc, c.id desc limit 1)`;

/** Lo bueno que de verdad dio el lote, en la unidad en que se anotó. */
export const CANTIDAD_BUENA_VIGENTE = sql`coalesce(${deLaUltimaCorreccion('cantidad_correcta')}, p.cantidad_buena)`;

export const VALOR_DE_REPARTO_VIGENTE = sql`coalesce(${deLaUltimaCorreccion('valor_de_reparto_nuevo')}, p.valor_de_reparto)`;

/** Lo que las correcciones aprobadas sumaron (o restaron) a lo que entró del producto `p`, en la unidad base. */
export const CAMBIO_EN_BASE = sql`coalesce((select sum(pc.diferencia_en_base) from produccion.productos_de_correccion pc
    join produccion.correcciones_de_peso c on c.id = pc.correccion_id
   where pc.producto_de_orden_id = p.id and c.estado = 'aprobada'), 0)`;

/** Lo bueno que hoy dice un lote de un solo producto; con varios, lo que guarda la cabecera (nada). */
export const PRODUCIDA_VIGENTE = sql<string | null>`coalesce((select ${CANTIDAD_BUENA_VIGENTE}
    from produccion.productos_de_orden p
   where p.orden_id = produccion.ordenes.id and produccion.ordenes.rinde <> 'varios'),
  produccion.ordenes.cantidad_producida)::numeric(14,4)::text`;
