/**
 * Busca en las funciones de la base parámetros que se llaman igual que una columna de lo que la función lee y que se
 * usan sin calificar (PL-RANGO). En una función SQL la columna gana al parámetro sin avisar: el filtro no se aplica. En
 * plpgsql la referencia ambigua falla al ejecutarse esa rama. Se escribe `funcion.parametro` o `$n`.
 */
import type pg from 'pg';

export interface Funcion {
  firma: string;
  codigo: string;
  cuerpoEstandar: boolean;
  parametros: string[];
  esquema: string;
  nombre: string;
  columnasQueDevuelve: string[];
}

export interface Relacion {
  esquema: string;
  nombre: string;
  columnas: string[];
}

const ESQUEMAS_AJENOS = `('pg_catalog', 'information_schema', 'pg_toast')`;

const FUNCIONES = `
  select p.oid::regprocedure::text as firma, p.prosrc as codigo, p.prosqlbody is not null as "cuerpoEstandar",
         n.nspname as esquema, p.proname as nombre,
         array(select a.nombre from unnest(p.proargnames) with ordinality a(nombre, i)
                where coalesce(p.proargmodes[a.i]::text, 'i') in ('i', 'b', 'v') and a.nombre <> '') as parametros,
         array(select a.nombre from unnest(p.proargnames) with ordinality a(nombre, i)
                where p.proargmodes[a.i]::text in ('o', 'b', 't')) as "columnasQueDevuelve"
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_language l on l.oid = p.prolang
   where n.nspname not in ${ESQUEMAS_AJENOS} and l.lanname in ('sql', 'plpgsql')
     and not exists (select 1 from pg_depend d
                      where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
   order by 1`;

const RELACIONES = `
  select n.nspname as esquema, c.relname as nombre,
         array(select a.attname::text from pg_attribute a
                where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columnas
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname not in ${ESQUEMAS_AJENOS} and c.relkind in ('r', 'v', 'm', 'p')`;

/** El código sin comentarios ni textos entre comillas: lo que la base lee como nombres. */
const sinTextos = (codigo: string): string =>
  codigo.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'/g, ' ').toLowerCase();

/** Quita los lugares donde un nombre solo puede ser una columna: las listas de `insert`, `on conflict` y `set`. */
const sinDestinos = (codigo: string): string =>
  codigo
    .replace(/(\binsert\s+into\s+[\w.]+(?:\s+as\s+\w+)?\s*)\([^()]*\)/g, '$1')
    .replace(/\bon\s+conflict\s*\([^()]*\)/g, ' ')
    .replace(/\bupdate\b[^;]*?\bset\b[^;]*?(?=\bwhere\b|\breturning\b|;|$)/g, (asignaciones) =>
      asignaciones.replace(/(\bset|,)\s*\w+\s*=/g, '$1 '),
    );

/** Las columnas de las tablas, vistas y funciones que el código lee, y los nombres que él mismo pone con `as`. */
function columnasALaVista(codigo: string, relaciones: readonly Relacion[], funciones: readonly Funcion[]): Set<string> {
  const usa = ({ esquema, nombre }: { esquema: string; nombre: string }) =>
    new RegExp(`\\b${esquema}\\.${nombre}\\b|\\b(?:from|join|update|into)\\s+${nombre}\\b`).test(codigo);
  return new Set([
    ...relaciones.filter(usa).flatMap(({ columnas }) => columnas),
    ...funciones.filter(usa).flatMap(({ columnasQueDevuelve }) => columnasQueDevuelve),
    ...[...codigo.matchAll(/\bas\s+(\w+)/g)].map(([, alias]) => alias!),
  ]);
}

/** ¿Aparece el nombre solo, sin `algo.` delante y sin ser un alias, un calificador o una llamada? */
const apareceSinCalificar = (codigo: string, nombre: string): boolean =>
  new RegExp(`(?<![\\w.$:])(?<!\\bas\\s+)${nombre}(?!\\w)(?!\\s*(?:\\.|\\(|=>))`).test(codigo);

/** `<firma>: <parámetro>` por cada parámetro que choca con una columna y se usa sin calificar. */
export function parametrosSinCalificar(funciones: readonly Funcion[], relaciones: readonly Relacion[]): string[] {
  return funciones.flatMap((funcion) => {
    if (funcion.cuerpoEstandar) return [`${funcion.firma}: usa begin atomic, que no se puede revisar`];
    const codigo = sinTextos(funcion.codigo);
    const columnas = columnasALaVista(codigo, relaciones, funciones);
    const utiles = sinDestinos(codigo);
    return funcion.parametros
      .filter((nombre) => columnas.has(nombre) && apareceSinCalificar(utiles, nombre))
      .map((nombre) => `${funcion.firma}: ${nombre}`);
  });
}

export async function revisarParametros(conexion: pg.Client): Promise<string[]> {
  const funciones = await conexion.query<Funcion>(FUNCIONES);
  const relaciones = await conexion.query<Relacion>(RELACIONES);
  return parametrosSinCalificar(funciones.rows, relaciones.rows);
}
