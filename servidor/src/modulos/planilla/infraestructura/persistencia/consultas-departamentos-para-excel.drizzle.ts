import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';

/** Los departamentos que el operador ve, para elegirlos por nombre o por código en el Excel de los puestos. */
export class ConsultasDepartamentosParaExcel {
  listar(): Promise<Array<{ id: string; nombre: string; codigo: string }>> {
    return transaccionEnCurso()
      .select({ id: departamentos.id, nombre: departamentos.nombre, codigo: departamentos.codigo })
      .from(departamentos)
      .orderBy(asc(departamentos.nombre));
  }
}
