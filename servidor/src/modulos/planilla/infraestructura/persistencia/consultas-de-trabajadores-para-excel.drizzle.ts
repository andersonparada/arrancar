import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Las personas que el operador ve, para elegirlas por nombre o por código en el Excel de los descuentos. */
export class ConsultasDeTrabajadoresParaExcel {
  listar(): Promise<Array<{ id: string; nombre: string; codigo: string }>> {
    return transaccionEnCurso()
      .select({ id: trabajadores.id, nombre: terceros.nombreMostrar, codigo: trabajadores.codigo })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .orderBy(asc(terceros.nombreMostrar));
  }
}
