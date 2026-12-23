import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';

/** Todas las unidades de la empresa (también las inactivas, para exportar), por nombre o símbolo en el Excel. */
export class ConsultasUnidadesParaExcel {
  listar(): Promise<Array<{ id: string; nombre: string; simbolo: string }>> {
    return transaccionEnCurso()
      .select({ id: unidades.id, nombre: unidades.nombre, simbolo: unidades.simbolo })
      .from(unidades)
      .orderBy(asc(unidades.nombre));
  }
}
