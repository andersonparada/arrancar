import { sql } from 'drizzle-orm';

/**
 * Lo que cambió el costo de lo que ya entró del producto `p` (`produccion.productos_de_orden`): los movimientos de valor
 * vigentes sobre su entrada.
 */
export const PUESTO_AL_DIA = sql`coalesce((select sum(m.costo_total + m.monto_a_resultados) from inventarios.movimientos m
    where m.movimiento_de_origen_id = p.movimiento_id and m.tipo = 'valor' and m.vigente), 0)`;
