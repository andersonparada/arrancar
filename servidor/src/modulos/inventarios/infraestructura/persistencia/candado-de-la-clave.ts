import { sql } from 'drizzle-orm';
import { usuarioDeLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Dos envíos a la vez con la misma clave hacen cola: el segundo ya ve lo que guardó el primero. */
export async function tomarCandadoDeLaClave(clave: string): Promise<void> {
  await transaccionEnCurso().execute(
    sql`select pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'inventarios.clave', ${clave}::text), 0))`,
  );
}

/** Para leer solo lo que guardó el mismo usuario. */
export const delMismoUsuario = () => sql`creado_por = ${sql.raw(usuarioDeLaTransaccion)}`;
