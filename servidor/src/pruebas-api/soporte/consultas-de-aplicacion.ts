import pg from 'pg';
import { configuracion } from '../../configuracion.js';

interface Sesion {
  cuentaId: string;
  empresaId: string;
  /** Sin él no hay usuario y los alcances por registro no dejan ver nada. */
  usuarioId?: string;
}

/**
 * Corre una consulta como la aplicación (`arrancar_app`, con RLS) con la cuenta y la empresa dadas en la sesión de la
 * transacción, que se deshace: sirve para probar las funciones `security definer` sin pasar por la API.
 */
export async function comoAplicacion<T extends pg.QueryResultRow>(
  { cuentaId, empresaId, usuarioId = '' }: Sesion,
  consulta: { sql: string; parametros: unknown[] },
): Promise<T[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(
      `select set_config('app.cuenta_id', $1, true), set_config('app.empresa_id', $2, true),
              set_config('app.usuario_id', $3, true)`,
      [cuentaId, empresaId, usuarioId],
    );
    return (await conexion.query<T>(consulta.sql, consulta.parametros)).rows;
  } finally {
    await conexion.query('rollback').catch(() => undefined);
    await conexion.end();
  }
}
