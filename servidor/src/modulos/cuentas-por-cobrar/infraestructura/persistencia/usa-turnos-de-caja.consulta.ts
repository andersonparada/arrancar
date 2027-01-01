import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Si la empresa tiene alguna caja con turnos activa, la vea o no quien pregunta. */
export async function usaTurnosDeCaja(): Promise<boolean> {
  const { rows } = await transaccionEnCurso().execute<{ usa: boolean }>(
    sql`select cuentas_por_cobrar.usa_turnos_de_caja() as usa`,
  );
  return rows[0]!.usa;
}
