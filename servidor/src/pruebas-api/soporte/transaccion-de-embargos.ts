import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { configuracion } from '../../configuracion.js';
import type { CuentaDePrueba } from './escenarios.js';

export type Sql = <T extends pg.QueryResultRow = pg.QueryResultRow>(texto: string, valores?: unknown[]) => Promise<T[]>;

export interface QuienEscribe {
  cuenta: CuentaDePrueba;
  /** Sin usuario, la transacción no fija `app.usuario_id`. */
  usuarioId?: string | null;
  /** Por omisión ve todas las localidades y todos los grupos. */
  alcanceTotal?: string;
}

/**
 * Varias sentencias en una sola transacción, con el rol de la aplicación y las variables que fija la unidad de trabajo:
 * así se prueba lo que la base cuida por debajo de los casos de uso.
 */
export async function comoUsuario<T>(quien: QuienEscribe, operacion: (sql: Sql) => Promise<T>): Promise<T> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(
      `select set_config('app.cuenta_id', $1, true), set_config('app.empresa_id', $2, true),
              set_config('app.usuario_id', $3, true), set_config('app.alcance_total', $4, true)`,
      [
        quien.cuenta.cuentaId,
        quien.cuenta.empresaId,
        quien.usuarioId ?? '',
        quien.alcanceTotal ?? 'empresas.localidades,planilla.grupos-de-pago',
      ],
    );
    const resultado = await operacion(async (texto, valores) => (await conexion.query(texto, valores)).rows as never);
    await conexion.query('commit');
    return resultado;
  } catch (error) {
    await conexion.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    await conexion.end();
  }
}

/** Un `insert` con las columnas dadas; devuelve la fila. */
export async function insertar<T extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: Sql,
  tabla: string,
  fila: Record<string, unknown>,
): Promise<T> {
  const columnas = Object.keys(fila);
  const marcas = columnas.map((_, i) => `$${i + 1}`).join(', ');
  const texto = `insert into planilla.${tabla} (${columnas.join(', ')}) values (${marcas}) returning *`;
  const [creada] = await sql<T>(texto, Object.values(fila));
  return creada!;
}

export const usuarios = () => ({ una: randomUUID(), otra: randomUUID(), tercera: randomUUID() });
