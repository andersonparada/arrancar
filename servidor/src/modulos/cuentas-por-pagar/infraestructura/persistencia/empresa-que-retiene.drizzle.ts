import { isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { EmpresaQueRetiene } from '../../aplicacion/casos-uso/compensaciones/dependencias-de-compensacion.js';

/** Con los datos fiscales vigentes en la fecha; sin ellos no se supone que la empresa retenga. */
export class EmpresaQueRetieneDrizzle implements EmpresaQueRetiene {
  async en(fecha: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ iva: datosFiscalesDeEmpresa.agenteDeRetencionIva, isr: datosFiscalesDeEmpresa.esAgenteDeRetencionIsr })
      .from(datosFiscalesDeEmpresa)
      .where(or(isNull(datosFiscalesDeEmpresa.vigenteDesde), lte(datosFiscalesDeEmpresa.vigenteDesde, fecha)))
      .orderBy(sql`${datosFiscalesDeEmpresa.vigenteDesde} desc nulls last`)
      .limit(1);
    return fila !== undefined && (fila.iva !== 'ninguno' || fila.isr);
  }
}
