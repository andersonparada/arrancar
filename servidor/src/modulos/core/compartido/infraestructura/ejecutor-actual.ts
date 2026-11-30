import type { BaseDatos, Ejecutor } from '../../base-datos/conexion.js';
import { hayUnidadDeTrabajoEnCurso, transaccionEnCurso } from './unidad-de-trabajo-postgres.js';

/**
 * Con quién consultar datos que no llevan seguridad por empresa (el catálogo de monedas, las cuentas y sus módulos,
 * la configuración): si hay una unidad de trabajo en curso se usa su transacción (la misma foto que el caso de uso y
 * sin tomar otra conexión del grupo, que con muchas transacciones a la vez lo agotaría); si no, la conexión directa.
 */
export function ejecutorActual(bd: BaseDatos): Ejecutor {
  return hayUnidadDeTrabajoEnCurso() ? transaccionEnCurso() : bd;
}
