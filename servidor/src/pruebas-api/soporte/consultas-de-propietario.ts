import pg from 'pg';
import { configuracion } from '../../configuracion.js';

/** Consulta a la base como propietario (sin RLS): para revisar lo que la aplicación no puede ver a su gusto. */
export async function comoPropietario<T extends pg.QueryResultRow>(sql: string, parametros: unknown[]): Promise<T[]> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    return (await conexion.query<T>(sql, parametros)).rows;
  } finally {
    await conexion.end();
  }
}

/**
 * Una función interna (`FUNCIONES_INTERNAS`) con la empresa de la sesión fijada, como la llama un disparador: la aplicación
 * no la ejecuta, y aun así debe responder solo de esa empresa. La consulta nombra su resultado `r`.
 */
export async function funcionInterna(empresaId: string, sql: string, parametros: unknown[]): Promise<unknown> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query(`select set_config('app.empresa_id', $1, false)`, [empresaId]);
    return (await conexion.query<{ r: unknown }>(sql, parametros)).rows[0]!.r;
  } finally {
    await conexion.end();
  }
}

/**
 * Prepara un caso que la base no deja escribir: apaga un disparador de la base de pruebas, hace la operación y lo
 * vuelve a encender.
 */
export async function sinDisparador(tabla: string, disparador: string, operacion: () => Promise<unknown>) {
  await comoPropietario(`alter table ${tabla} disable trigger ${disparador}`, []);
  try {
    await operacion();
  } finally {
    await comoPropietario(`alter table ${tabla} enable trigger ${disparador}`, []);
  }
}
