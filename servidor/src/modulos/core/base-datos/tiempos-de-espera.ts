import { sql } from 'drizzle-orm';

/** Cuánto espera una solicitud por una conexión libre del grupo antes de fallar, en milisegundos. */
export const ESPERA_POR_CONEXION_MS = 10_000;

/** Cuánto espera una transacción por un bloqueo de otra antes de rendirse (SQLSTATE `55P03`), en milisegundos. */
export const ESPERA_POR_BLOQUEO_MS = 5_000;

/** Cuánto puede una transacción quedarse abierta sin recibir órdenes antes de que PostgreSQL la cierre, en milisegundos. */
export const INACTIVIDAD_EN_TRANSACCION_MS = 60_000;

/**
 * Fragmento para el `select set_config(...)` con que cada transacción fija sus variables: los tiempos de espera valen
 * solo para ella. Así una transacción lenta no deja a las demás esperando para siempre ni agota el grupo de conexiones.
 */
export const fijarTiemposDeEspera = sql`set_config('lock_timeout', ${String(ESPERA_POR_BLOQUEO_MS)}, true),
               set_config('idle_in_transaction_session_timeout', ${String(INACTIVIDAD_EN_TRANSACCION_MS)}, true)`;
