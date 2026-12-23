import type pg from 'pg';

type Conexion = Pick<pg.Client, 'query'>;

async function nombres(conexion: Conexion, consulta: string, valores: unknown[] = []): Promise<string[]> {
  return (await conexion.query<{ nombre: string }>(consulta, valores)).rows.map(({ nombre }) => nombre);
}

/** Las tablas a las que llega `truncate <raices> cascade`: ellas y todas las que las referencian, directa o indirectamente. */
export function tablasAlcanzadas(conexion: Conexion, raices: readonly string[]): Promise<string[]> {
  return nombres(
    conexion,
    `with recursive alcanzadas (tabla) as (
       select unnest($1::regclass[])::oid
       union
       select llave.conrelid from pg_constraint llave join alcanzadas on llave.confrelid = alcanzadas.tabla
       where llave.contype = 'f'
     )
     select tabla::regclass::text as nombre from alcanzadas order by 1`,
    [raices],
  );
}

/** De esas tablas, las que tienen alguna fila. */
export function tablasConFilas(conexion: Conexion, tablas: readonly string[]): Promise<string[]> {
  const porTabla = tablas.map((tabla) => `select '${tabla}' as nombre where exists (select 1 from ${tabla})`);
  return nombres(conexion, porTabla.join(' union all '));
}

/**
 * Deja vacías las mismas tablas que `truncate <raices> cascade`, pero solo trabaja en las que tienen filas: `truncate`
 * vuelve a crear los archivos de las más de 300 tablas y tarda unos segundos aunque estén vacías. Mientras borra,
 * `session_replication_role = replica` apaga las llaves foráneas y los disparadores (los de solo agregar lo impedirían);
 * no queda nada suelto, porque se vacía también todo lo que las referencia. `vacuum` las deja en cero bytes, como `truncate`: si
 * quedaran huecos, las filas nuevas los ocuparían y saldrían en otro orden que el de su registro. Solo para pruebas: pide ser
 * superusuario.
 */
export async function vaciarTablas(conexion: Conexion, raices: readonly string[]): Promise<void> {
  const llenas = await tablasConFilas(conexion, await tablasAlcanzadas(conexion, raices));
  if (llenas.length === 0) return;
  const borrados = llenas.map((tabla) => `delete from ${tabla}`);
  await conexion.query(['begin', 'set local session_replication_role = replica', ...borrados, 'commit'].join('; '));
  await conexion.query(`vacuum ${llenas.join(', ')}`);
}
