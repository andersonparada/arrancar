import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { conceptosDeIngreso } from '../../../libro-de-ventas/infraestructura/persistencia/conceptos-de-ingreso.tablas.js';

/** Los artículos de Inventarios que el Excel de productos puede elegir, por nombre o por código. */
export class ArticulosParaProductosDrizzle {
  listar() {
    return transaccionEnCurso()
      .select({ id: articulos.id, nombre: articulos.nombre, codigo: articulos.codigo })
      .from(articulos)
      .orderBy(asc(articulos.nombre));
  }
}

/** Los conceptos de ingreso del Libro de ventas que el Excel de productos puede elegir, por nombre. */
export class ConceptosParaProductosDrizzle {
  listar() {
    return transaccionEnCurso()
      .select({ id: conceptosDeIngreso.id, nombre: conceptosDeIngreso.nombre })
      .from(conceptosDeIngreso)
      .orderBy(asc(conceptosDeIngreso.nombre));
  }
}
