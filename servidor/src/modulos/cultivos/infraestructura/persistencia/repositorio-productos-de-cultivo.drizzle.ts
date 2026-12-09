import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioProductosDeCultivo } from '../../aplicacion/puertos/productos-de-cultivo.js';
import type { DatosDeProducto } from '../../dominio/productos-de-cultivo.js';
import { productosDeCultivo } from './productos-de-cultivo.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioProductosDeCultivoDrizzle implements RepositorioProductosDeCultivo {
  async reemplazar(cultivoId: string, empresaId: string, productos: readonly DatosDeProducto[]): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.delete(productosDeCultivo).where(eq(productosDeCultivo.cultivoId, cultivoId));
    if (productos.length === 0) return;
    await transaccion
      .insert(productosDeCultivo)
      .values(productos.map((producto) => ({ ...producto, cultivoId, empresaId })));
  }
}
