import { sql } from 'drizzle-orm';
import { ESPERA_POR_BLOQUEO_MS } from '../../../core/base-datos/tiempos-de-espera.js';
import { interpretarErrorDePostgres } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { OperacionOcupada } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { FuncionesOcupadas } from '../../aplicacion/errores-de-funciones.js';
import type { CandadoDeFunciones } from '../../aplicacion/puertos/puertos-de-funciones.js';

/** Cuánto espera quien cambia las funciones por el candado exclusivo antes de pedir que reintenten, en milisegundos. */
export const ESPERA_DE_FUNCIONES_MS = 2_000;

/** La clave lleva la empresa de la transacción: cada empresa tiene su propio candado (§24.10-S5, H-7). */
const CLAVE = sql`hashtextextended('cuentas-por-cobrar.funciones:' || current_setting('app.empresa_id', true), 0)`;

const CLAVE_DEL_DINERO = sql`hashtextextended('cuentas-por-cobrar.dinero-guardado:' || current_setting('app.empresa_id', true), 0)`;

/**
 * El candado consultivo de las funciones de una empresa (precedente: `activos-fijos/.../cierres.drizzle.ts`). Es de
 * transacción: el compartido lo toma quien opera con una función y el exclusivo, quien las cambia. Como cada
 * transacción ya fija `lock_timeout` general, el exclusivo lo acorta para que quien cambia las funciones no se quede
 * esperando mientras otros siguen vendiendo.
 */
export class CandadoDeFuncionesDrizzle implements CandadoDeFunciones {
  async tomarCompartido(): Promise<void> {
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock_shared(${CLAVE})`);
  }

  async tomarDelDineroGuardado(): Promise<void> {
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(${CLAVE_DEL_DINERO})`);
  }

  /** @throws FuncionesOcupadas si no lo consigue en `ESPERA_DE_FUNCIONES_MS`. */
  async tomarExclusivo(): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.execute(sql`select set_config('lock_timeout', ${String(ESPERA_DE_FUNCIONES_MS)}, true)`);
    try {
      await transaccion.execute(sql`select pg_advisory_xact_lock(${CLAVE})`);
    } catch (error) {
      throw interpretarErrorDePostgres(error) instanceof OperacionOcupada ? new FuncionesOcupadas() : error;
    }
    await transaccion.execute(sql`select set_config('lock_timeout', ${String(ESPERA_POR_BLOQUEO_MS)}, true)`);
  }
}
