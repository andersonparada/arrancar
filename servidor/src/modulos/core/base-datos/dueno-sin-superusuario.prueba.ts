/**
 * Prueba de integración contra PostgreSQL (R-7): todo el sistema se migra desde cero con un dueño de la base que no es
 * superusuario. Si una migración nueva pidiera más privilegios, en producción la instalación se detendría.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONSULTA_DEL_ROL, motivosDeRolInseguro, type RolConectado } from '../../../arranque-seguro.js';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { grupoConexiones } from './conexion.js';
import { migrarModulos } from './migrador.js';

const urlDelSuperusuario = new URL(configuracion.DATABASE_URL_PROPIETARIO!);
const base = `${urlDelSuperusuario.pathname.slice(1)}_dueno`;
const rol = `${base}_rol`;

function urlDe(usuario: string): string {
  const url = new URL(urlDelSuperusuario);
  url.username = usuario;
  url.password = usuario;
  url.pathname = `/${base}`;
  return url.href;
}

async function consultar<T extends pg.QueryResultRow>(url: string, sql: string): Promise<T[]> {
  const conexion = new pg.Client({ connectionString: url });
  await conexion.connect();
  try {
    return (await conexion.query<T>(sql)).rows;
  } finally {
    await conexion.end();
  }
}

const comoSuperusuario = (sql: string) => consultar(urlDelSuperusuario.href, sql);

async function borrar(): Promise<void> {
  await comoSuperusuario(`drop database if exists ${base} with (force)`);
  await comoSuperusuario(`drop role if exists ${rol}`);
}

beforeAll(async () => {
  await borrar();
  await comoSuperusuario(
    `create role ${rol} login nosuperuser nocreatedb nocreaterole nobypassrls noreplication password '${rol}'`,
  );
  await comoSuperusuario(`create database ${base} owner ${rol}`);
  await comoSuperusuario(`grant connect on database ${base} to arrancar_app`);
});

afterAll(async () => {
  await borrar();
  await grupoConexiones.end();
});

describe('el dueño de la base no es superusuario', () => {
  it('migra todos los módulos desde cero y queda como dueño de todas las tablas', async () => {
    const migrados = await migrarModulos(urlDe(rol), definicionesModulos);
    expect(migrados).toContain('core');
    const [rolLeido] = await consultar<RolConectado>(urlDe(rol), CONSULTA_DEL_ROL);
    expect(motivosDeRolInseguro(rolLeido!)).toEqual(['es dueño de la base']);
    const ajenas = await consultar(
      urlDe(rol),
      `select schemaname, tablename from pg_tables
        where schemaname not in ('pg_catalog', 'information_schema') and tableowner <> current_user`,
    );
    expect(ajenas).toEqual([]);
  }, 180_000);
});
