import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioProductosSanitarios } from '../../aplicacion/puertos/repositorio-productos-sanitarios.js';
import type { ProductoSanitario, ProductoSanitarioId } from '../../dominio/producto-sanitario.js';
import { mapeadorDeProductoSanitario } from './producto-sanitario.mapeador.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioProductosSanitariosDrizzle implements RepositorioProductosSanitarios {
  async buscar(id: ProductoSanitarioId): Promise<ProductoSanitario | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(productosSanitarios)
      .where(eq(productosSanitarios.id, id.valor));
    return fila ? mapeadorDeProductoSanitario.aEntidad(fila) : null;
  }

  async agregar(productoSanitario: ProductoSanitario): Promise<void> {
    await transaccionEnCurso().insert(productosSanitarios).values(mapeadorDeProductoSanitario.aFila(productoSanitario));
  }

  async guardar(productoSanitario: ProductoSanitario): Promise<void> {
    await transaccionEnCurso()
      .update(productosSanitarios)
      .set(mapeadorDeProductoSanitario.aFila(productoSanitario))
      .where(eq(productosSanitarios.id, productoSanitario.id.valor));
  }

  async eliminar(productoSanitario: ProductoSanitario): Promise<void> {
    await transaccionEnCurso()
      .delete(productosSanitarios)
      .where(eq(productosSanitarios.id, productoSanitario.id.valor));
  }
}
