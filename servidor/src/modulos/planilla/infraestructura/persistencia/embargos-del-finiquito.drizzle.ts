import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EmbargosDelFiniquito } from '../../aplicacion/puertos/puertos-de-descuentos-del-finiquito.js';

/** Las dos funciones de la base leen los embargos sin limitar por localidad ni grupo y solo devuelven ids. */
export class EmbargosDelFiniquitoDrizzle implements EmbargosDelFiniquito {
  async anotarConsiderados(planillaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select planilla.anotar_embargos_considerados(${planillaId}::uuid)`);
  }

  async recibosSinConsiderar(reciboIds: readonly string[]): Promise<string[]> {
    const lista = sql.join(
      reciboIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute<{ recibo_id: string }>(
      sql`select recibo_id from planilla.recibos_con_embargo_sin_considerar(array[${lista}]::uuid[])`,
    );
    return rows.map((fila) => fila.recibo_id);
  }
}
