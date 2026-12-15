import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ModoDeCandadoDelMes } from '../../aplicacion/puertos/cargos-de-depreciacion.js';

const CANDADO = {
  compartido: sql`pg_advisory_xact_lock_shared`,
  exclusivo: sql`pg_advisory_xact_lock`,
} as const;

/** Candado de Cultivos por empresa y mes: la carga lo toma compartido y el veto de la reapertura, exclusivo. */
export async function bloquearCargosDelMes(entrada: { mes: string; modo: ModoDeCandadoDelMes }): Promise<void> {
  await transaccionEnCurso().execute(
    sql`select ${CANDADO[entrada.modo]}(hashtextextended('cultivos.cargos-del-mes:' || current_setting('app.empresa_id', true) || ':' || ${entrada.mes}, 0))`,
  );
}
