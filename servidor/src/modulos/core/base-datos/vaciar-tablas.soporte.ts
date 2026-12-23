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

/** Consulta que dice, de esas tablas, cuáles tienen alguna fila. */
const consultaDeLlenas = (tablas: readonly string[]): string =>
  tablas.map((tabla) => `select '${tabla}' as nombre where exists (select 1 from ${tabla})`).join(' union all ');

/** De esas tablas, las que tienen alguna fila. */
export function tablasConFilas(conexion: Conexion, tablas: readonly string[]): Promise<string[]> {
  return nombres(conexion, consultaDeLlenas(tablas));
}

/**
 * Todo en una sola orden: si algo falla, la conexión no se queda dentro de una transacción a medias. El candado espera a lo que
 * otra conexión esté escribiendo, como hace `truncate`; si no, esa fila quedaría suelta para la prueba siguiente.
 */
const ordenDeVaciado = (tablas: readonly string[]): string => `do $vaciar$
  declare llena text;
  begin
    if current_database() !~ '_[0-9]+$' or current_setting('is_superuser') <> 'on' then
      raise exception 'vaciarTablas es solo para las bases de pruebas y con la conexión de su dueño: no vacía %', current_database();
    end if;
    perform set_config('session_replication_role', 'replica', true);
    lock table ${tablas.join(', ')} in share row exclusive mode;
    for llena in ${consultaDeLlenas(tablas)} loop
      execute 'delete from ' || llena;
    end loop;
  end $vaciar$`;

/**
 * Deja vacías las mismas tablas que `truncate <raices> cascade`, pero solo trabaja en las que tienen filas: `truncate`
 * vuelve a crear los archivos de las más de 300 tablas y tarda unos segundos aunque estén vacías. Mientras borra,
 * `session_replication_role = replica` apaga las llaves foráneas y los disparadores (los de solo agregar lo impedirían);
 * no queda nada suelto, porque se vacía también todo lo que las referencia. `vacuum` las deja en cero bytes, como `truncate`: si
 * quedaran huecos, las filas nuevas los ocuparían y saldrían en otro orden que el de su registro.
 * @throws Error si la base no es de pruebas o la conexión no es la del dueño.
 */
export async function vaciarTablas(conexion: Conexion, raices: readonly string[]): Promise<void> {
  const tablas = await tablasAlcanzadas(conexion, raices);
  await conexion.query(ordenDeVaciado(tablas));
  const conPaginas = await nombres(
    conexion,
    'select nombre from unnest($1::text[]) as nombre where pg_relation_size(nombre::regclass) > 0',
    [tablas],
  );
  if (conPaginas.length > 0) await conexion.query(`vacuum ${conPaginas.join(', ')}`);
}
