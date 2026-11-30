import { sql } from 'drizzle-orm';
import type { CuotaDeMovimientoDto } from '../../aplicacion/dto/movimiento.dto.js';
import { cuotasDeTarjeta } from './cuotas-de-tarjeta.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Las cuotas del movimiento, en orden (vacío si no es una compra en cuotas). */
export const cuotasDelMovimiento = sql<CuotaDeMovimientoDto[]>`coalesce((
  select json_agg(json_build_object('numero', ${cuotasDeTarjeta.numero}, 'monto', (${cuotasDeTarjeta.monto})::text,
    'conciliada', ${cuotasDeTarjeta.conciliacionId} is not null) order by ${cuotasDeTarjeta.numero})
  from ${cuotasDeTarjeta}
  where ${cuotasDeTarjeta.movimientoId} = ${movimientos.id}
), '[]'::json)`;
