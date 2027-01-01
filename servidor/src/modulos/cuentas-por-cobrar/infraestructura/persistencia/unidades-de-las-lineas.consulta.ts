import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { productos } from './productos.tablas.js';

/**
 * El símbolo («lb», «l») de cada producto que se vende por peso o volumen, para que el comprobante diga en qué va su
 * cantidad. Lo que se vende por pieza no aparece.
 */
export async function simbolosDeLoPesado(productoIds: string[]): Promise<Map<string, string>> {
  if (!productoIds.length) return new Map();
  const filas = await transaccionEnCurso()
    .select({ productoId: productos.id, simbolo: unidades.simbolo })
    .from(productos)
    .innerJoin(articulos, eq(articulos.id, productos.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .where(
      and(
        inArray(productos.id, productoIds),
        // Lo que se hace al momento de venderlo se cuenta por porción, no por lo que pesa.
        ne(productos.descarga, 'receta'),
        sql`${unidades.magnitud} in ('masa', 'volumen')`,
      ),
    );
  return new Map(filas.map(({ productoId, simbolo }) => [productoId, simbolo]));
}
