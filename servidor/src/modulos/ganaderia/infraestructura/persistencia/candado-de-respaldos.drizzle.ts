import { sql } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CandadoDeRespaldos } from '../../aplicacion/puertos/candado-de-respaldos.js';

/** La empresa sale del contexto y no de `current_setting`: con una clave nula la función no bloquearía, sin avisar. */
const clave = () => sql`hashtextextended(${`ganaderia.respaldos:${contextoEnCurso().empresaId}`}, 0)`;

export class CandadoDeRespaldosDrizzle implements CandadoDeRespaldos {
  async tomarExclusivo(): Promise<void> {
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(${clave()})`);
  }

  async tomarCompartido(): Promise<void> {
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock_shared(${clave()})`);
  }
}
