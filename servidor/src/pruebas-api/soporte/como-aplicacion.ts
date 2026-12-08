import pg from 'pg';
import { configuracion } from '../../configuracion.js';

export interface VariablesDeLaTransaccion {
  usuarioId?: string;
  cuentaId?: string;
}

/**
 * Corre la consulta en una transacción que siempre se deshace, con las variables de seguridad indicadas. Por omisión se
 * conecta como `arrancar_app` (con RLS); con `comoDueno` lo hace como propietario, para revisar solo los checks y los
 * disparadores. Nada de lo que haga queda en la base.
 */
export async function enTransaccionQueSeDeshace<T>(
  variables: VariablesDeLaTransaccion,
  consulta: (conexion: pg.Client) => Promise<T>,
  opciones: { comoDueno?: boolean } = {},
): Promise<T> {
  const url = opciones.comoDueno ? configuracion.DATABASE_URL_PROPIETARIO : configuracion.DATABASE_URL;
  const conexion = new pg.Client({ connectionString: url });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(`select set_config('app.usuario_id', $1, true), set_config('app.cuenta_id', $2, true)`, [
      variables.usuarioId ?? '',
      variables.cuentaId ?? '',
    ]);
    return await consulta(conexion);
  } finally {
    await conexion.query('rollback').catch(() => undefined);
    await conexion.end();
  }
}

/** El error de PostgreSQL que rechazó la sentencia (`restriccion` o `codigo`), o `null` si pasó. */
export async function rechazoDe(
  variables: VariablesDeLaTransaccion,
  sentencia: string,
  opciones: { parametros?: unknown[]; comoDueno?: boolean } = {},
): Promise<{ restriccion: string | null; codigo: string | null } | null> {
  try {
    await enTransaccionQueSeDeshace(variables, (conexion) => conexion.query(sentencia, opciones.parametros), {
      comoDueno: opciones.comoDueno,
    });
    return null;
  } catch (error) {
    const { constraint, code } = error as pg.DatabaseError;
    return { restriccion: constraint ?? null, codigo: code ?? null };
  }
}
