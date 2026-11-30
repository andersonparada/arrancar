import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioProductos } from '../../aplicacion/puertos/repositorio-productos.js';
import type { Producto, ProductoId } from '../../dominio/producto.js';
import { componentesDeCombo } from './combos-y-menus.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { mapeadorDeProducto } from './producto.mapeador.js';
import { productos } from './productos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioProductosDrizzle implements RepositorioProductos {
  async buscar(id: ProductoId): Promise<Producto | null> {
    const tx = transaccionEnCurso();
    const [fila] = await tx.select().from(productos).where(eq(productos.id, id.valor));
    if (!fila) return null;
    const componentes = await tx
      .select()
      .from(componentesDeCombo)
      .where(eq(componentesDeCombo.comboId, id.valor))
      .orderBy(asc(componentesDeCombo.productoId));
    return mapeadorDeProducto.aEntidad(fila, componentes);
  }

  async agregar(producto: Producto): Promise<void> {
    await transaccionEnCurso().insert(productos).values(mapeadorDeProducto.aFila(producto));
    await this.escribirComponentes(producto);
  }

  async guardar(producto: Producto): Promise<void> {
    const tx = transaccionEnCurso();
    await tx.update(productos).set(mapeadorDeProducto.aFila(producto)).where(eq(productos.id, producto.id.valor));
    await tx.delete(componentesDeCombo).where(eq(componentesDeCombo.comboId, producto.id.valor));
    await this.escribirComponentes(producto);
  }

  async eliminar(producto: Producto): Promise<void> {
    const tx = transaccionEnCurso();
    await tx.delete(componentesDeCombo).where(eq(componentesDeCombo.comboId, producto.id.valor));
    await tx.delete(productos).where(eq(productos.id, producto.id.valor));
  }

  async tieneVentas(id: ProductoId): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: lineasDeVenta.id })
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.productoId, id.valor))
      .limit(1);
    return fila !== undefined;
  }

  private async escribirComponentes(producto: Producto): Promise<void> {
    const { id, empresaId, componentes } = producto.instantanea();
    if (componentes.length === 0) return;
    const filas = componentes.map(({ productoId, cantidad }) => ({
      empresaId: empresaId.valor,
      comboId: id.valor,
      productoId,
      cantidad,
    }));
    await transaccionEnCurso().insert(componentesDeCombo).values(filas);
  }
}
