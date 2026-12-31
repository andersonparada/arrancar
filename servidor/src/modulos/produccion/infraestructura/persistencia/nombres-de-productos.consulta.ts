import { sql } from 'drizzle-orm';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { recetas } from './recetas.tablas.js';

/** Los productos principales de lo que dio el lote. */
const delLote = sql`(select string_agg(a.nombre, ', ' order by p.orden) from produccion.productos_de_orden p
    join inventarios.articulos a on a.id = p.articulo_id
   where p.orden_id = ${ordenes.id} and p.clase = 'principal')`;

/** Los productos principales de la última versión de la receta. */
const deLaReceta = sql`(select string_agg(a.nombre, ', ' order by p.orden) from produccion.productos_de_version p
    join inventarios.articulos a on a.id = p.articulo_id
   where p.clase = 'principal' and p.version_id =
     (select v.id from produccion.versiones v where v.receta_id = ${recetas.id} order by v.numero desc limit 1))`;

/**
 * Cómo se nombra lo que hace una receta: su artículo o, si da varios, sus productos principales. La consulta une
 * `articulos` por la izquierda con el de la receta.
 */
export const productoDeLaReceta = sql<string>`coalesce(${articulos.nombre}, ${deLaReceta}, '')`;

/** Lo mismo para un lote: manda lo que de verdad salió. */
export const productoDelLote = sql<string>`coalesce(${articulos.nombre}, ${delLote}, ${deLaReceta}, '')`;
