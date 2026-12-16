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

/** Cuánto puede tardar cada consulta de solo lectura (`UnidadDeTrabajo.consultar`) antes de que PostgreSQL la cancele (`57014`), en milisegundos. */
export const ESPERA_POR_CONSULTA_MS = 2_000;

/** Cuánto espera una consulta de solo lectura por un bloqueo antes de rendirse, en milisegundos. */
export const ESPERA_POR_BLOQUEO_EN_CONSULTA_MS = 1_000;

/**
 * Lo mismo que `fijarTiemposDeEspera`, pero para las consultas de solo lectura: más cortos, porque son límites de
 * seguridad del servidor y no interpretaciones de negocio.
 */
export const fijarTiemposDeConsulta = sql`set_config('lock_timeout', ${String(ESPERA_POR_BLOQUEO_EN_CONSULTA_MS)}, true),
               set_config('statement_timeout', ${String(ESPERA_POR_CONSULTA_MS)}, true),
               set_config('idle_in_transaction_session_timeout', ${String(INACTIVIDAD_EN_TRANSACCION_MS)}, true)`;

/** Cuánto puede tardar en total el cálculo del avance de la puesta en marcha; los pasos que no alcanzan a empezar dan `null`. */
export const PRESUPUESTO_DE_LA_SOLICITUD_MS = 5_000;
