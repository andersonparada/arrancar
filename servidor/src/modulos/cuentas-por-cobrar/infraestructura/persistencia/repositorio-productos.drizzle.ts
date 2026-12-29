import { and, asc, eq, sql } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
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

  async platillosDe(articuloId: string): Promise<Producto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(productos)
      .where(and(eq(productos.articuloId, articuloId), eq(productos.tipo, 'platillo')))
      .orderBy(asc(productos.nombre));
    return filas.map((fila) => mapeadorDeProducto.aEntidad(fila, []));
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

  /**
   * «Tiene ventas» no puede depender de las cajas que ve quien pregunta (las líneas se ven por caja): se lee con el
   * alcance de las cajas abierto solo para esta consulta, y se devuelve únicamente el booleano.
   */
  async tieneVentas(id: ProductoId): Promise<boolean> {
    const tx = transaccionEnCurso();
    const propio = contextoEnCurso().recursosAlcanceTotal ?? [];
    await fijarAlcance(propio.includes(CAJAS) ? propio : [...propio, CAJAS]);
    try {
      const [fila] = await tx
        .select({ id: lineasDeVenta.id })
        .from(lineasDeVenta)
        .where(eq(lineasDeVenta.productoId, id.valor))
        .limit(1);
      return fila !== undefined;
    } finally {
      await fijarAlcance(propio);
    }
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

const CAJAS = 'cuentas-por-cobrar.cajas';

async function fijarAlcance(recursos: readonly string[]): Promise<void> {
  await transaccionEnCurso().execute(sql`select set_config('app.alcance_total', ${recursos.join(',')}, true)`);
}
