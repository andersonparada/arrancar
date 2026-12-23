/**
 * Prueba de inventario contra PostgreSQL (H-13; `docs/modulos/diseno-rls-de-core.md`, R-6): recorre `pg_proc` completo y
 * dice el nombre de la función que no fija bien su `search_path` o cuyo permiso de ejecución no es el declarado.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { grupoConexiones } from './conexion.js';
import { FUNCIONES_DE_LA_APLICACION, FUNCIONES_INTERNAS } from './ejecucion-de-funciones.js';
import { migrarModulos } from './migrador.js';

interface Funcion {
  funcion: string;
  definer: boolean;
  disparador: boolean;
  delSistema: boolean;
  rutas: string[];
  aplicacion: boolean;
  otrosRoles: string[];
}

const INVENTARIO = `
  select p.oid::regprocedure::text as funcion, p.prosecdef as definer,
         p.prorettype = 'trigger'::regtype as disparador, p.pronamespace = 'pg_catalog'::regnamespace as "delSistema",
         array(select substr(a, length('search_path=') + 1) from unnest(p.proconfig) a
                where a like 'search_path=%') as rutas,
         has_function_privilege('arrancar_app', p.oid, 'execute') as aplicacion,
         array(select case when x.grantee = 0 then 'public' else x.grantee::regrole::text end
                 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x
                where x.privilege_type = 'EXECUTE' and x.grantee <> p.proowner
                  and x.grantee <> 'arrancar_app'::regrole) as "otrosRoles"
    from pg_proc p
   where not exists (select 1 from pg_depend d
                      where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
   order by 1`;

let propietario: pg.Client;

const inventario = async (): Promise<Funcion[]> => (await propietario.query<Funcion>(INVENTARIO)).rows;

function problemasDeLaRuta({ definer, disparador, delSistema, rutas }: Funcion): string[] {
  if (delSistema) return [];
  if (rutas.length === 0) return definer || disparador ? ['no fija search_path'] : [];
  const elementos = rutas[0]!.split(',').map((elemento) => elemento.trim());
  const bienPuesta = elementos.indexOf('pg_temp') === elementos.length - 1;
  return bienPuesta ? [] : ['su search_path no termina en un único pg_temp'];
}

function problemasDeEjecucion({ funcion, definer, disparador, aplicacion, otrosRoles }: Funcion): string[] {
  if (!definer) return [];
  const abierta = otrosRoles.length > 0 ? [`la ejecuta ${otrosRoles.join(', ')}`] : [];
  if (disparador) return aplicacion ? [...abierta, 'es de disparador y la ejecuta arrancar_app'] : abierta;
  const deLaAplicacion = FUNCIONES_DE_LA_APLICACION.includes(funcion);
  const interna = FUNCIONES_INTERNAS.includes(funcion);
  if (deLaAplicacion === interna) return [...abierta, 'debe estar declarada en una de las dos listas'];
  const distinta = deLaAplicacion !== aplicacion;
  return distinta ? [...abierta, 'su permiso no es el declarado'] : abierta;
}

/** `<función>: <problema>` por cada incumplimiento. */
const incumplimientos = (funciones: readonly Funcion[]): string[] =>
  funciones.flatMap((funcion) =>
    [...problemasDeLaRuta(funcion), ...problemasDeEjecucion(funcion)].map(
      (problema) => `${funcion.funcion}: ${problema}`,
    ),
  );

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
});

afterAll(async () => {
  await propietario.end();
  await grupoConexiones.end();
});

describe('inventario de funciones', () => {
  it('todas fijan su ruta como deben y tienen el permiso de ejecución declarado', async () => {
    expect(incumplimientos(await inventario())).toEqual([]);
  });

  it('las listas no repiten firmas ni nombran funciones que ya no existen', async () => {
    const existentes = new Set((await inventario()).filter((f) => f.definer && !f.disparador).map((f) => f.funcion));
    const declaradas = [...FUNCIONES_DE_LA_APLICACION, ...FUNCIONES_INTERNAS];

    expect(declaradas.filter((firma) => !existentes.has(firma))).toEqual([]);
    expect(new Set(declaradas).size).toBe(declaradas.length);
  });

  it('detecta una función mala y la nombra', async () => {
    await propietario.query('begin');
    try {
      await propietario.query(`
        create schema sonda_h13;
        create function sonda_h13.mala() returns void language sql security definer as 'select';
        create function sonda_h13.sin_ruta() returns trigger language plpgsql as $$ begin return new; end $$`);

      expect(incumplimientos(await inventario())).toEqual([
        'sonda_h13.mala(): no fija search_path',
        'sonda_h13.mala(): la ejecuta public',
        'sonda_h13.mala(): debe estar declarada en una de las dos listas',
        'sonda_h13.sin_ruta(): no fija search_path',
      ]);
    } finally {
      await propietario.query('rollback');
    }
  });
});
