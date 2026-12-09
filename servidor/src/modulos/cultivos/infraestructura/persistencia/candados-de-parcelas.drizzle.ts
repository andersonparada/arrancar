import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CandadosDeParcelas } from '../../aplicacion/puertos/siembras.js';

/**
 * Un candado de la transacción por parcela (`pg_advisory_xact_lock`): dos ciclos que se registran a la vez en la misma
 * parcela hacen fila en vez de pasar los dos la comprobación del área. Se toman en el orden en que llegan los ids, que
 * quien llama ya ordena, para que dos transacciones con las mismas parcelas no se bloqueen en cruz.
 */
export class CandadosDeParcelasDrizzle implements CandadosDeParcelas {
  async tomar(parcelaIds: readonly string[]): Promise<void> {
    for (const parcelaId of parcelaIds) {
      await transaccionEnCurso().execute(
        sql`select pg_advisory_xact_lock(hashtext(${`cultivos.parcela:${parcelaId}`}))`,
      );
    }
  }
}
