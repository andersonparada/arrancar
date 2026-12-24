import pg from 'pg';
import { BarreraDeDemo, conBase, exigirBaseDeDemo, type BaseDeDemo, type EntornoDeDemo } from './entorno.js';

const OBJETO_EN_USO = '55006';

/** B4. @throws BarreraDeDemo si la base tiene alguna cuenta que no es de la demo. */
export function exigirSoloCuentasDeDemo(base: string, cuentas: readonly string[], deLaDemo: readonly string[]): void {
  const ajenas = cuentas.filter((cuenta) => !deLaDemo.includes(cuenta));
  if (ajenas.length === 0) return;
  throw new BarreraDeDemo(`La base ${base} tiene cuentas que no son de la demo (${ajenas.length}): no se toca.`);
}

async function conConexion<T>(
  configuracion: pg.ClientConfig,
  trabajo: (conexion: pg.Client) => Promise<T>,
): Promise<T> {
  const conexion = new pg.Client(configuracion);
  await conexion.connect();
  try {
    return await trabajo(conexion);
  } finally {
    await conexion.end();
  }
}

/** Los nombres de las cuentas de una base, con una conexión de solo lectura; ninguna si todavía no tiene tablas. */
export async function cuentasEnLaBase(connectionString: string): Promise<string[]> {
  const configuracion = { connectionString, options: '-c default_transaction_read_only=on' };
  return conConexion(configuracion, async (conexion) => {
    const tabla = await conexion.query<{ hay: boolean }>(`select to_regclass('core.cuentas') is not null as hay`);
    if (!tabla.rows[0]?.hay) return [];
    const { rows } = await conexion.query<{ nombre: string }>('select nombre from core.cuentas');
    return rows.map(({ nombre }) => nombre);
  });
}

/** Crea, copia y borra las dos bases de la demo. Es el único SQL que escribe la demo. */
export class BasesDeDemo {
  constructor(
    private readonly entorno: EntornoDeDemo,
    private readonly leerCuentas = cuentasEnLaBase,
  ) {}

  async existe(base: BaseDeDemo): Promise<boolean> {
    return this.administrar(async (conexion) => {
      const { rowCount } = await conexion.query('select 1 from pg_database where datname = $1', [base]);
      return rowCount === 1;
    });
  }

  /** B4 sobre las dos bases que existan, con conexiones de solo lectura. */
  async exigirSoloDeDemo(cuentasDeDemo: readonly string[], bases: readonly BaseDeDemo[]): Promise<void> {
    for (const base of bases) {
      if (await this.existe(base)) exigirSoloCuentasDeDemo(base, await this.cuentasDe(base), cuentasDeDemo);
    }
  }

  /** La deja vacía y recién creada. */
  async recrear(base: BaseDeDemo): Promise<void> {
    await this.borrar(base);
    await this.crear(base);
  }

  /** @throws BarreraDeDemo si algo la tiene abierta. */
  async borrar(base: BaseDeDemo): Promise<void> {
    const nombre = pg.escapeIdentifier(exigirBaseDeDemo(base));
    await this.sinUso((conexion) => conexion.query(`drop database if exists ${nombre}`));
  }

  /** Reemplaza `destino` por una copia de `origen`. */
  async copiar(origen: BaseDeDemo, destino: BaseDeDemo): Promise<void> {
    await this.borrar(destino);
    await this.crear(destino, origen);
  }

  /** Una conexión abierta a la base de trabajo: mientras viva, PostgreSQL no deja borrarla. */
  async retener(base: BaseDeDemo): Promise<() => Promise<void>> {
    const url = conBase(this.entorno.urlDeAplicacion, exigirBaseDeDemo(base));
    const conexion = new pg.Client({ connectionString: url });
    await conexion.connect();
    return () => conexion.end();
  }

  private async crear(base: BaseDeDemo, plantilla?: BaseDeDemo): Promise<void> {
    const nombre = pg.escapeIdentifier(exigirBaseDeDemo(base));
    const clon = plantilla ? ` template ${pg.escapeIdentifier(exigirBaseDeDemo(plantilla))}` : '';
    const dueno = pg.escapeIdentifier(decodeURIComponent(new URL(this.entorno.urlDePropietario).username));
    const aplicacion = pg.escapeIdentifier(decodeURIComponent(new URL(this.entorno.urlDeAplicacion).username));
    await this.sinUso(async (conexion) => {
      await conexion.query(`create database ${nombre} owner ${dueno}${clon}`);
      await conexion.query(`grant connect on database ${nombre} to ${aplicacion}`);
      await conexion.query(`revoke temporary on database ${nombre} from public`);
    });
  }

  private cuentasDe(base: BaseDeDemo): Promise<string[]> {
    return this.leerCuentas(conBase(this.entorno.urlDePropietario, exigirBaseDeDemo(base)));
  }

  private administrar<T>(trabajo: (conexion: pg.Client) => Promise<T>): Promise<T> {
    return conConexion({ connectionString: conBase(this.entorno.urlDePropietario, 'postgres') }, trabajo);
  }

  private async sinUso(trabajo: (conexion: pg.Client) => Promise<unknown>): Promise<void> {
    try {
      await this.administrar(trabajo);
    } catch (error) {
      if ((error as { code?: string }).code !== OBJETO_EN_USO) throw error;
      throw new BarreraDeDemo('La base de la demo está abierta: cierre demo:servir y repita la orden.');
    }
  }
}
