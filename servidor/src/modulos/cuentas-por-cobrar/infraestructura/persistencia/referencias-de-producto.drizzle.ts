import { and, eq, inArray, sql } from 'drizzle-orm';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import type {
  ArticuloReferido,
  ProductoReferido,
  ReferenciasDeProducto,
} from '../../aplicacion/puertos/referencias-de-producto.js';
import { componentesDeCombo } from './combos-y-menus.tablas.js';
import { productos } from './productos.tablas.js';

/** Lee lo que un producto referencia con la RLS de la empresa de la transacción en curso. */
export class ReferenciasDeProductoDrizzle implements ReferenciasDeProducto {
  async articulo(id: string): Promise<ArticuloReferido | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: articulos.id, tipoDeInventario: articulos.tipoDeInventario })
      .from(articulos)
      .where(eq(articulos.id, id));
    return fila ?? null;
  }

  async articuloActivoConNombre(nombre: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: articulos.nombre })
      .from(articulos)
      .where(
        and(
          eq(articulos.activo, true),
          sql`${nombreNormalizado(articulos.nombre)} = core.nombre_normalizado(${nombre})`,
        ),
      )
      .limit(1);
    return fila?.nombre ?? null;
  }

  async conceptoDeIngresoExiste(id: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id })
      .from(conceptosDeIngreso)
      .where(eq(conceptosDeIngreso.id, id));
    return fila !== undefined;
  }

  async esComponenteDeCombo(id: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: componentesDeCombo.productoId })
      .from(componentesDeCombo)
      .where(eq(componentesDeCombo.productoId, id))
      .limit(1);
    return fila !== undefined;
  }

  async productos(ids: readonly string[]): Promise<ProductoReferido[]> {
    if (ids.length === 0) return [];
    return transaccionEnCurso()
      .select({ id: productos.id, tipo: productos.tipo, precioAlVender: productos.precioAlVender })
      .from(productos)
      .where(inArray(productos.id, [...ids]));
  }
}
