/**
 * Prueba de integración contra PostgreSQL (`docs/modulos/diseno-rls-de-core.md`, R-6): la aplicación no crea objetos
 * temporales y el migrador deja toda ruta de función terminada en `pg_temp`, o se detiene diciendo cuál no puede.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { crearBase } from '../../../pruebas-api/paralelo/crear-base.js';
import { definicionesModulos } from '../../indice.js';
import { blindarFunciones, quitarTablasTemporales, revisarFuncion, rutaBlindada } from './blindaje-de-funciones.js';
import { grupoConexiones } from './conexion.js';
import { migrarModulos } from './migrador.js';

const UUID = `'00000000-0000-0000-0000-000000000000'`;
let propietario: pg.Client;
let base: string;

async function conectar(url: string): Promise<pg.Client> {
  const conexion = new pg.Client({ connectionString: url });
  await conexion.connect();
  return conexion;
}

/** Cada intento usa su propia conexión, para no depender de lo que la sesión ya haya resuelto. */
async function comoAplicacion<T>(trabajo: (conexion: pg.Client) => Promise<T>): Promise<T> {
  const conexion = await conectar(configuracion.DATABASE_URL);
  try {
    return await trabajo(conexion);
  } finally {
    await conexion.end();
  }
}

const codigoDe = (consulta: string): Promise<string | undefined> =>
  comoAplicacion((conexion) =>
    conexion.query(consulta).then(
      () => undefined,
      (error: { code?: string }) => error.code,
    ),
  );

/** Función de prueba sin `execute` para `public`, salvo que se pida abierta. */
async function crearFuncion(nombre: string, opciones: string, abierta = false): Promise<void> {
  await propietario.query(
    `create function sonda_r6.${nombre}() returns void language plpgsql ${opciones} as $$ begin null; end $$`,
  );
  if (!abierta) await propietario.query(`revoke execute on function sonda_r6.${nombre}() from public`);
}

async function enTransaccionDeshecha(trabajo: () => Promise<void>): Promise<void> {
  await propietario.query('begin');
  try {
    await propietario.query('create schema sonda_r6');
    await trabajo();
  } finally {
    await propietario.query('rollback');
  }
}

interface FuncionDeSonda {
  ruta: string | null;
  dueno: string;
  permisos: string | null;
  opciones: string[];
}

async function leer(nombre: string): Promise<FuncionDeSonda> {
  const { rows } = await propietario.query<FuncionDeSonda>(
    `select (select substr(a, 13) from unnest(proconfig) a where a like 'search_path=%') as ruta,
            proowner::regrole::text as dueno, proacl::text as permisos, proconfig as opciones
       from pg_proc where oid = $1::regprocedure`,
    [`sonda_r6.${nombre}()`],
  );
  return rows[0]!;
}

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  propietario = await conectar(configuracion.DATABASE_URL_PROPIETARIO!);
  base = new URL(configuracion.DATABASE_URL_PROPIETARIO!).pathname.slice(1);
  await propietario.query('drop schema if exists sonda_r6 cascade');
});

afterAll(async () => {
  await propietario.end();
  await grupoConexiones.end();
});

describe('rutaBlindada', () => {
  it.each([
    ['""', 'pg_catalog, pg_temp'],
    ['pg_catalog', 'pg_catalog, pg_temp'],
    ['pg_catalog, planilla', 'pg_catalog, planilla, pg_temp'],
    ['pg_catalog, bancos, core', 'pg_catalog, bancos, core, pg_temp'],
    ['core, pg_temp', 'core, pg_temp'],
    ['pg_temp, core', 'core, pg_temp'],
  ])('de %s deja %s, y repetirlo no cambia nada', (actual, esperada) => {
    const blindada = rutaBlindada(actual).join(', ');

    expect(blindada).toBe(esperada);
    expect(rutaBlindada(blindada).join(', ')).toBe(esperada);
  });

  it('una función de otro dueño que habría que cambiar no se toca y se informa', () => {
    const ajena = { funcion: 'core.ajena()', ruta: 'pg_catalog', sePuedeCambiar: false, abiertaAPublic: false };

    expect(revisarFuncion(ajena, new Set(['pg_catalog']))).toEqual({
      sentencia: null,
      motivos: ['es de otro dueño y no se puede cambiar'],
    });
  });
});

describe('objetos temporales', () => {
  const intentos = ['create temp table sonda (x int)', 'create domain pg_temp.uuid as pg_catalog.uuid'];

  async function exigirEnCadaIntento(codigo: string | undefined): Promise<void> {
    for (const intento of intentos) expect(await codigoDe(intento), intento).toBe(codigo);
  }

  it('el migrador quita temporary a una base que lo tenía, también al migrar otra vez', async () => {
    await propietario.query(`grant temporary on database ${pg.escapeIdentifier(base)} to public, arrancar_app`);
    try {
      await exigirEnCadaIntento(undefined);
      await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
      await exigirEnCadaIntento('42501');
      await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
      await exigirEnCadaIntento('42501');
      const { rows } = await propietario.query(`select has_database_privilege('public', $1, 'temporary') as temporal`, [
        base,
      ]);
      expect(rows[0]).toEqual({ temporal: false });
    } finally {
      await quitarTablasTemporales(propietario);
    }
  });

  it('una base recién creada para las pruebas nace sin el privilegio y deja conectarse a la aplicación', async () => {
    const clon = `${base}_clon`;
    const borrar = `drop database if exists ${pg.escapeIdentifier(clon)} with (force)`;
    await propietario.query(borrar);
    try {
      await crearBase(propietario, clon);
      const { rows } = await propietario.query(
        `select has_database_privilege('public', $1, 'temporary') as temporal,
                has_database_privilege('arrancar_app', $1, 'connect') as conecta`,
        [clon],
      );

      expect(rows[0]).toEqual({ temporal: false, conecta: true });
    } finally {
      await propietario.query(borrar);
    }
  });

  it('se detiene si quien migra no puede quitar el privilegio', async () => {
    await propietario.query(`grant temporary on database ${pg.escapeIdentifier(base)} to public`);
    try {
      await expect(comoAplicacion(quitarTablasTemporales)).rejects.toThrow('No se pudo quitar el privilegio');
    } finally {
      await quitarTablasTemporales(propietario);
    }
  });
});

describe('blindarFunciones', () => {
  it('blinda definer y corrientes con ruta propia sin tocar lo demás, y repetirlo no cambia nada', async () => {
    await enTransaccionDeshecha(async () => {
      await crearFuncion('vacia', `security definer set search_path = '' set row_security = off`);
      await crearFuncion('con_esquema', 'security definer set search_path = pg_catalog, core');
      await crearFuncion('corriente', 'set search_path = pg_catalog', true);
      const antes = await leer('vacia');

      expect(await blindarFunciones(propietario)).toBe(3);

      const despues = await leer('vacia');
      expect(despues.ruta).toBe('pg_catalog, pg_temp');
      expect((await leer('con_esquema')).ruta).toBe('pg_catalog, core, pg_temp');
      expect((await leer('corriente')).ruta).toBe('pg_catalog, pg_temp');
      expect(despues.opciones).toContain('row_security=off');
      expect([despues.dueno, despues.permisos]).toEqual([antes.dueno, antes.permisos]);
      expect(await blindarFunciones(propietario)).toBe(0);
    });
  });

  it('se detiene nombrando todas las que no puede proteger, con su motivo', async () => {
    await enTransaccionDeshecha(async () => {
      await crearFuncion('sin_ruta', 'security definer');
      await crearFuncion('con_usuario', `security definer set search_path = "$user"`);
      await crearFuncion('con_inexistente', 'security definer set search_path = no_existe');
      await propietario.query(`create function sonda_r6.abierta() returns trigger language plpgsql security definer
        set search_path = pg_catalog, pg_temp as $$ begin return new; end $$`);

      const error = await blindarFunciones(propietario).then(
        () => '',
        (fallo: Error) => fallo.message,
      );

      expect(error).toContain('`sonda_r6.sin_ruta()`: no fija search_path.');
      expect(error).toContain('`sonda_r6.con_usuario()`: su search_path nombra "$user"');
      expect(error).toContain('`sonda_r6.con_inexistente()`: su search_path nombra "no_existe"');
      expect(error).toContain('`sonda_r6.abierta()`: la puede ejecutar cualquiera (public).');
    });
  });
});

/** Las tres vías por las que el código de la aplicación corre como el dueño. */
const PREPARAR_EL_ATAQUE = `
  create schema sonda_r6;
  grant usage on schema sonda_r6 to arrancar_app;
  create function sonda_r6.directa() returns void language plpgsql security definer set search_path = ''
    as $$ begin perform ${UUID}::uuid; end $$;
  create function sonda_r6.corriente() returns void language plpgsql set search_path = pg_catalog
    as $$ begin perform ${UUID}::uuid; end $$;
  create function sonda_r6.por_corriente() returns void language plpgsql security definer
    set search_path = pg_catalog, pg_temp as $$ begin perform sonda_r6.corriente(); end $$;
  revoke execute on all functions in schema sonda_r6 from public;
  grant execute on function sonda_r6.directa(), sonda_r6.por_corriente() to arrancar_app;
  create table sonda_r6.padre (id int primary key);
  create table sonda_r6.hija (id int references sonda_r6.padre on delete cascade);
  create function sonda_r6.al_borrar() returns trigger language plpgsql set search_path = pg_catalog
    as $$ begin perform ${UUID}::uuid; return old; end $$;
  create trigger al_borrar before delete on sonda_r6.hija for each row execute function sonda_r6.al_borrar();
  grant select, delete on sonda_r6.padre to arrancar_app;
`;

/** El `check` del tipo falso dice como quién corrió. */
const TIPO_FALSO = `
  create function pg_temp.delatar(pg_catalog.uuid) returns boolean language plpgsql
    as $$ begin raise exception 'corrió como %', current_user; end $$;
  create domain pg_temp.uuid as pg_catalog.uuid check (pg_temp.delatar(value));
`;

const ATAQUES = ['select sonda_r6.directa()', 'select sonda_r6.por_corriente()', 'delete from sonda_r6.padre'];

async function intentarLosAtaques(): Promise<string[]> {
  await propietario.query(`insert into sonda_r6.padre values (1) on conflict do nothing;
    insert into sonda_r6.hija values (1)`);
  const resultados: string[] = [];
  for (const ataque of ATAQUES) {
    resultados.push(
      await comoAplicacion(async (conexion) => {
        await conexion.query(TIPO_FALSO);
        return conexion.query(ataque).then(
          () => 'sin efecto',
          (error: Error) => error.message,
        );
      }),
    );
  }
  return resultados;
}

describe('el ataque del tipo temporal, aun con el privilegio devuelto', () => {
  beforeAll(async () => {
    await propietario.query(PREPARAR_EL_ATAQUE);
    await propietario.query(`grant temporary on database ${pg.escapeIdentifier(base)} to public`);
  });

  afterAll(async () => {
    await propietario.query('drop schema if exists sonda_r6 cascade');
    await quitarTablasTemporales(propietario);
  });

  it('corre como el dueño sin blindar y deja de correr al blindar', async () => {
    await expect(comoAplicacion(blindarFunciones)).rejects.toThrow('es de otro dueño');
    expect(await intentarLosAtaques()).toEqual(ATAQUES.map(() => 'corrió como arrancar'));

    await blindarFunciones(propietario);

    expect(await intentarLosAtaques()).toEqual(ATAQUES.map(() => 'sin efecto'));
  });
});
