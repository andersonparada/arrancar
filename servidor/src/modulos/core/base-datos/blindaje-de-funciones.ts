/**
 * Cierra la vía para correr código como el dueño de la base por medio de un tipo temporal
 * (`docs/modulos/diseno-rls-de-core.md`, R-6): la aplicación no crea objetos temporales y toda función que fija su
 * `search_path` lo termina en `pg_temp`. El migrador lo aplica en cada corrida; repetirlo no cambia nada.
 */
import pg from 'pg';

export const ROL_APLICACION = 'arrancar_app';

/** Una función `security definer` o que fija su propio `search_path`, como la lee el catálogo. */
export interface FuncionLeida {
  readonly funcion: string;
  readonly ruta: string | null;
  readonly sePuedeCambiar: boolean;
  readonly abiertaAPublic: boolean;
}

const CONSULTA_DE_FUNCIONES = `
  select p.oid::regprocedure::text as funcion,
         (select substr(a, length('search_path=') + 1) from unnest(p.proconfig) a where a like 'search_path=%') as ruta,
         pg_has_role(p.proowner, 'usage') as "sePuedeCambiar",
         p.prosecdef and has_function_privilege('public', p.oid, 'execute') as "abiertaAPublic"
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname <> 'information_schema' and n.nspname !~ '^pg_' and p.prokind <> 'a'
     and not exists (select 1 from pg_depend d
                      where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
     and (p.prosecdef or exists (select 1 from unnest(p.proconfig) a where a like 'search_path=%'))
   order by 1`;

/** Esquemas en los que se puede confiar: existen y la aplicación no puede crear nada en ellos. */
const CONSULTA_DE_ESQUEMAS = `select nspname as nombre from pg_namespace
  where not has_schema_privilege('${ROL_APLICACION}', oid, 'create')`;

const AYUDA = `La ruta se corrige en una migración con \`alter function … set search_path = pg_catalog, <esquemas que usa>, pg_temp\`; el
permiso, con \`revoke execute on function … from public\`. Si acaba de restaurar un respaldo con \`--no-privileges\` o \`-x\`,
no las corrija a mano: restáurelo de nuevo sin esa opción, porque también faltan los demás permisos.`;

async function puedeCrearTemporales(conexion: pg.Client): Promise<boolean> {
  const { rows } = await conexion.query<{ puede: boolean }>(
    `select has_database_privilege('${ROL_APLICACION}', current_database(), 'temporary') as puede`,
  );
  return rows[0]!.puede;
}

/**
 * Quita a `public` y a la aplicación el privilegio de crear objetos temporales en la base actual.
 * @throws Error si quien migra no puede quitarlo (`revoke` solo daría un aviso).
 */
export async function quitarTablasTemporales(conexion: pg.Client): Promise<void> {
  if (!(await puedeCrearTemporales(conexion))) return;
  const { rows } = await conexion.query<{ base: string }>('select current_database() as base');
  const base = pg.escapeIdentifier(rows[0]!.base);
  await conexion.query(`revoke temporary on database ${base} from public, ${ROL_APLICACION}`);
  if (await puedeCrearTemporales(conexion)) {
    throw new Error(
      `No se pudo quitar el privilegio temporary a ${ROL_APLICACION} en la base ${base}: migre con el dueño de la base.`,
    );
  }
}

const elementosDe = (ruta: string): string[] =>
  ruta
    .split(',')
    .map((elemento) => elemento.trim().replace(/^"(.*)"$/, '$1'))
    .filter((elemento) => elemento !== '');

/** La misma ruta con `pg_temp` una sola vez y al final; la vacía pasa a `pg_catalog, pg_temp`. */
export function rutaBlindada(ruta: string): string[] {
  const propios = elementosDe(ruta).filter((elemento) => elemento !== 'pg_temp');
  return [...(propios.length > 0 ? propios : ['pg_catalog']), 'pg_temp'];
}

const cambiaLaRuta = (ruta: string): boolean => rutaBlindada(ruta).join(', ') !== ruta;

function motivosDeLaRuta(funcion: FuncionLeida, confiables: ReadonlySet<string>): string[] {
  if (funcion.ruta === null) return ['no fija search_path'];
  const motivos = rutaBlindada(funcion.ruta)
    .filter((esquema) => esquema !== 'pg_temp' && !confiables.has(esquema))
    .map((esquema) => `su search_path nombra "${esquema}", que no existe o donde la aplicación puede crear objetos`);
  if (!funcion.sePuedeCambiar && cambiaLaRuta(funcion.ruta)) motivos.push('es de otro dueño y no se puede cambiar');
  return motivos;
}

/** Sentencia que blinda la ruta, o `null` si no hace falta o no se puede. */
function sentenciaDe(funcion: FuncionLeida, motivos: readonly string[]): string | null {
  if (funcion.ruta === null || motivos.length > 0 || !cambiaLaRuta(funcion.ruta)) return null;
  const ruta = rutaBlindada(funcion.ruta).map((esquema) => pg.escapeIdentifier(esquema));
  return `alter routine ${funcion.funcion} set search_path = ${ruta.join(', ')};`;
}

/** Qué hacer con una función: la sentencia que la arregla y los motivos por los que no se puede proteger. */
export function revisarFuncion(
  funcion: FuncionLeida,
  confiables: ReadonlySet<string>,
): { sentencia: string | null; motivos: string[] } {
  const deRuta = motivosDeLaRuta(funcion, confiables);
  const deAcceso = funcion.abiertaAPublic ? ['la puede ejecutar cualquiera (public)'] : [];
  return { sentencia: sentenciaDe(funcion, deRuta), motivos: [...deRuta, ...deAcceso] };
}

function errorDeFunciones(problemas: readonly string[]): Error {
  return new Error(`Hay funciones que el migrador no puede proteger:\n${problemas.join('\n')}\n\n${AYUDA}`);
}

/**
 * Deja con `pg_temp` al final la ruta de toda función que la fija, en una sola consulta.
 * @returns Cuántas funciones cambió.
 * @throws Error que nombra todas las que no puede proteger; las demás quedan arregladas.
 */
export async function blindarFunciones(conexion: pg.Client): Promise<number> {
  const { rows: esquemas } = await conexion.query<{ nombre: string }>(CONSULTA_DE_ESQUEMAS);
  const confiables = new Set(esquemas.map((esquema) => esquema.nombre));
  const { rows: funciones } = await conexion.query<FuncionLeida>(CONSULTA_DE_FUNCIONES);
  const revisadas = funciones.map((funcion) => ({ funcion, ...revisarFuncion(funcion, confiables) }));
  const sentencias = revisadas.flatMap(({ sentencia }) => sentencia ?? []);
  if (sentencias.length > 0) await conexion.query(sentencias.join('\n'));
  const problemas = revisadas
    .filter(({ motivos }) => motivos.length > 0)
    .map(({ funcion, motivos }) => `- \`${funcion.funcion}\`: ${motivos.join('; ')}.`);
  if (problemas.length > 0) throw errorDeFunciones(problemas);
  return sentencias.length;
}
