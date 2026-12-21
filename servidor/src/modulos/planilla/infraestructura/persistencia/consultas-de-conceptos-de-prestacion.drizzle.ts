import { asc, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conceptos } from './conceptos.tablas.js';

/** Los conceptos de aguinaldo y de Bono 14 de la empresa, para elegirlos por nombre o por código en el Excel de novedades. */
export class ConsultasDeConceptosDePrestacionDrizzle {
  listar(): Promise<Array<{ id: string; nombre: string; codigo: string }>> {
    return transaccionEnCurso()
      .select({ id: conceptos.id, nombre: conceptos.nombre, codigo: conceptos.codigo })
      .from(conceptos)
      .where(inArray(conceptos.naturaleza, ['aguinaldo', 'bono_14']))
      .orderBy(asc(conceptos.nombre));
  }
}
