import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';

/** Todos los artículos de la empresa (también los inactivos, para exportar), por nombre o código en el Excel. */
export class ConsultasArticulosParaExcel {
  listar(): Promise<Array<{ id: string; nombre: string; codigo: string }>> {
    return transaccionEnCurso()
      .select({ id: articulos.id, nombre: articulos.nombre, codigo: articulos.codigo })
      .from(articulos)
      .orderBy(asc(articulos.nombre));
  }
}
