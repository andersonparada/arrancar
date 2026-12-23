/**
 * Prueba de integración contra PostgreSQL del vaciado que usan las demás pruebas: debe llegar a las mismas tablas que
 * `truncate … cascade`, también a las de solo agregar, sin tocar los catálogos ni dejar apagadas las llaves foráneas.
 */
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { migrarModulos } from './migrador.js';
import { tablasAlcanzadas, tablasConFilas, vaciarTablas } from './vaciar-tablas.soporte.js';

const RAICES = ['core.cuentas', 'core.usuarios'];
const ESPERAN_UN_CANDADO =
  "select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'";
let propietario: pg.Client;

const contar = async (tabla: string): Promise<number> =>
  (await propietario.query<{ n: number }>(`select count(*)::int as n from ${tabla}`)).rows[0]!.n;

/** Una cuenta con su empresa y una entrada de auditoría, que impide borrar la cuenta mientras la llave esté encendida. */
async function sembrar(): Promise<void> {
  await propietario.query(`
    with cuenta as (insert into core.cuentas (nombre) values ('Vaciado') returning id),
      empresa as (insert into core.empresas (cuenta_id, nombre) select id, 'Vaciado' from cuenta returning id, cuenta_id)
    insert into core.auditoria (cuenta_id, empresa_id, recurso, registro_id, accion)
    select cuenta_id, id, 'empresas.empresas', id::text, 'eliminar' from empresa`);
}

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
});

beforeEach(() => vaciarTablas(propietario, RAICES));

afterAll(() => propietario.end());

describe('vaciarTablas', () => {
  it('llega a las mismas tablas que alcanza PostgreSQL al truncar en cascada', async () => {
    const avisadas: string[] = [];
    const anotar = ({ message }: { message?: string }) => avisadas.push(/table "(.+)"/.exec(message ?? '')?.[1] ?? '');
    propietario.on('notice', anotar);
    // eslint-disable-next-line no-restricted-syntax -- es la referencia con la que se compara
    await propietario.query(`begin; truncate ${RAICES.join(', ')} cascade; rollback`);
    propietario.off('notice', anotar);

    const sinEsquema = (tabla: string) => tabla.split('.').at(-1)!.replaceAll('"', '');
    const alcanzadas = (await tablasAlcanzadas(propietario, RAICES)).map(sinEsquema);
    expect(alcanzadas.length).toBeGreaterThan(300);
    expect(alcanzadas.sort()).toEqual([...RAICES.map(sinEsquema), ...avisadas].sort());
  });

  it('borra lo sembrado, también lo que solo se agrega, y no toca los catálogos', async () => {
    const catalogo = await contar('core.recursos_de_auditoria_permanente');
    await sembrar();
    await expect(propietario.query('delete from core.cuentas')).rejects.toThrow();

    await vaciarTablas(propietario, RAICES);

    expect(await tablasConFilas(propietario, await tablasAlcanzadas(propietario, RAICES))).toEqual([]);
    expect(catalogo).toBeGreaterThan(0);
    expect(await contar('core.recursos_de_auditoria_permanente')).toBe(catalogo);
  });

  it('espera a lo que otra conexión está escribiendo: no deja filas sueltas para la prueba siguiente', async () => {
    await sembrar();
    const otra = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
    await otra.connect();
    await otra.query('begin');
    await otra.query(`insert into core.auditoria (cuenta_id, empresa_id, recurso, registro_id, accion)
      select cuenta_id, id, 'empresas.empresas', id::text, 'eliminar' from core.empresas`);

    const vaciado = vaciarTablas(propietario, RAICES);
    await vi.waitUntil(async () => (await otra.query(ESPERAN_UN_CANDADO)).rowCount);
    await otra.query('commit');
    await vaciado;
    await otra.end();

    expect(await contar('core.auditoria')).toBe(0);
  });

  it('no vacía una base que no es de pruebas', async () => {
    const url = new URL(configuracion.DATABASE_URL_PROPIETARIO!);
    url.pathname = '/postgres';
    const ajena = new pg.Client({ connectionString: url.toString() });
    await ajena.connect();
    await expect(vaciarTablas(ajena, ['pg_catalog.pg_class'])).rejects.toThrow('solo para las bases de pruebas');
    await ajena.end();
  });

  it('deja encendidas las llaves foráneas en la misma conexión', async () => {
    await sembrar();
    await vaciarTablas(propietario, RAICES);

    const { rows } = await propietario.query<{ rol: string }>(
      `select current_setting('session_replication_role') as rol`,
    );
    expect(rows[0]!.rol).toBe('origin');
    await expect(
      propietario.query(`insert into core.empresas (cuenta_id, nombre) values (gen_random_uuid(), 'Sin cuenta')`),
    ).rejects.toThrow(/foreign key/);
  });

  it.each([1, 5000])(
    'no deja huecos donde había %i filas: lo que se registre después sale en su orden',
    async (filas) => {
      await propietario.query(
        `insert into core.cuentas (nombre) select repeat('x', 400) from generate_series(1, ${filas})`,
      );
      const tamano = async () =>
        Number((await propietario.query(`select pg_relation_size('core.cuentas') as t`)).rows[0].t);
      expect(await tamano()).toBeGreaterThan(0);

      await vaciarTablas(propietario, RAICES);

      expect(await tamano()).toBe(0);
    },
  );
});
