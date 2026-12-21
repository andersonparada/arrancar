import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

/** Los terceros de la cuenta, para elegir al beneficiario de una retención por su nombre en el Excel de los descuentos. */
export class ConsultasDeTercerosParaExcel {
  listar(): Promise<Array<{ id: string; nombre: string }>> {
    return transaccionEnCurso()
      .select({ id: terceros.id, nombre: terceros.nombreMostrar })
      .from(terceros)
      .orderBy(asc(terceros.nombreMostrar));
  }
}
