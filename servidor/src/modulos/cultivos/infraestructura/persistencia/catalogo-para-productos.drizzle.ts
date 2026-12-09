import { inArray } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { CatalogoParaProductos } from '../../aplicacion/puertos/productos-de-cultivo.js';
import type { ArticuloDeProducto } from '../../dominio/productos-de-cultivo.js';
import { destinos } from './destinos.tablas.js';

/**
 * Lee los artículos de Inventarios y los destinos con la seguridad por empresa (RLS): lo que la empresa no ve no
 * existe. La llave foránea sola no basta porque PostgreSQL la revisa sin RLS.
 */
export class CatalogoParaProductosDrizzle implements CatalogoParaProductos {
  async articulos(ids: readonly string[]): Promise<ArticuloDeProducto[]> {
    if (ids.length === 0) return [];
    return transaccionEnCurso()
      .select({
        id: articulos.id,
        nombre: articulos.nombre,
        activo: articulos.activo,
        tipoDeInventario: articulos.tipoDeInventario,
        unidadBaseId: articulos.unidadBaseId,
        manejaLotes: articulos.manejaLotes,
      })
      .from(articulos)
      .where(inArray(articulos.id, [...ids]));
  }

  async exigirDestinos(ids: readonly string[]): Promise<void> {
    const unicos = [...new Set(ids)];
    if (unicos.length === 0) return;
    const visibles = await transaccionEnCurso()
      .select({ id: destinos.id })
      .from(destinos)
      .where(inArray(destinos.id, unicos));
    if (visibles.length !== unicos.length) throw new RecursoNoEncontrado('El destino');
  }
}
