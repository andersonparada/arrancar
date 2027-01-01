import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HayTrabajadores } from '../../aplicacion/puertos/puerto-de-hay-trabajadores.js';

/** La empresa es la de la transacción (`planilla.hay_trabajadores`, sin alcance). */
export class HayTrabajadoresDrizzle implements HayTrabajadores {
  async enLaEmpresa(): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ hay: boolean }>(
      sql`select planilla.hay_trabajadores() as hay`,
    );
    return rows[0]!.hay;
  }
}
