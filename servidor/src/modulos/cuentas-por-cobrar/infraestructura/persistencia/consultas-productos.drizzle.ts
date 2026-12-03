import { asc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';
import type { ComponenteDeComboDto, ProductoDto } from '../../aplicacion/dto/producto.dto.js';
import type { ConsultasProductos } from '../../aplicacion/puertos/consultas-productos.js';
import { componentesDeCombo } from './combos-y-menus.tablas.js';
import { mapeadorDeProducto } from './producto.mapeador.js';
import { productos } from './productos.tablas.js';

/** Las lecturas se apoyan en la RLS de cada tabla: Inventarios y el Libro de ventas se leen aunque estén apagados. */
export class ConsultasProductosDrizzle implements ConsultasProductos {
  async listar(): Promise<ProductoDto[]> {
    const filas = await this.consulta().orderBy(asc(productos.nombre));
    const porCombo = await this.componentesDe(filas.map((fila) => fila.id));
    return filas.map((fila) => mapeadorDeProducto.aDto(fila, porCombo.get(fila.id) ?? []));
  }

  async obtener(productoId: string): Promise<ProductoDto> {
    const [fila] = await this.consulta().where(eq(productos.id, productoId));
    if (!fila) throw new RecursoNoEncontrado('El producto');
    const porCombo = await this.componentesDe([productoId]);
    return mapeadorDeProducto.aDto(fila, porCombo.get(productoId) ?? []);
  }

  private consulta() {
    return transaccionEnCurso()
      .select({
        ...getTableColumns(productos),
        articuloNombre: articulos.nombre,
        conceptoDeIngresoNombre: conceptosDeIngreso.nombre,
      })
      .from(productos)
      .leftJoin(articulos, eq(articulos.id, productos.articuloId))
      .leftJoin(conceptosDeIngreso, eq(conceptosDeIngreso.id, productos.conceptoDeIngresoId));
  }

  /** Los componentes de varios combos de una vez, agrupados por combo y por nombre del componente. */
  private async componentesDe(ids: readonly string[]): Promise<Map<string, ComponenteDeComboDto[]>> {
    const porCombo = new Map<string, ComponenteDeComboDto[]>();
    if (ids.length === 0) return porCombo;
    const filas = await transaccionEnCurso()
      .select({
        comboId: componentesDeCombo.comboId,
        productoId: componentesDeCombo.productoId,
        cantidad: componentesDeCombo.cantidad,
        productoNombre: productos.nombre,
      })
      .from(componentesDeCombo)
      .innerJoin(productos, eq(productos.id, componentesDeCombo.productoId))
      .where(inArray(componentesDeCombo.comboId, [...ids]))
      .orderBy(asc(productos.nombre));
    for (const { comboId, ...componente } of filas) {
      porCombo.set(comboId, [...(porCombo.get(comboId) ?? []), componente]);
    }
    return porCombo;
  }
}
