import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * Corre `select exists(<consulta>)` en la unidad de trabajo en curso. Es lo único que un paso de la puesta en
 * marcha necesita para decir «hecho»: un booleano, nunca un conteo ni una fila.
 */
export async function existe(consulta: SQL): Promise<boolean> {
  const filas = await transaccionEnCurso().execute<{ hay: boolean }>(sql`select exists(${consulta}) as hay`);
  return filas.rows[0]?.hay === true;
}
