import { asc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { ArticuloLigable, ArticulosDeInventarios } from '../../aplicacion/puertos/articulos-de-inventarios.js';

/** Lee `inventarios.articulos`: solo ve los de la empresa activa (RLS), existan o no en otra. */
export class ArticulosDeInventariosDrizzle implements ArticulosDeInventarios {
  async exigir(articuloId: string): Promise<void> {
    const [fila] = await transaccionEnCurso()
      .select({ id: articulos.id })
      .from(articulos)
      .where(eq(articulos.id, articuloId));
    if (!fila) throw new RecursoNoEncontrado('El artículo');
  }

  listar(): Promise<ArticuloLigable[]> {
    return transaccionEnCurso()
      .select({ id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre })
      .from(articulos)
      .orderBy(asc(articulos.nombre));
  }
}
