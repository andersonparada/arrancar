import { isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { RegimenesDeLaEmpresa } from '../../aplicacion/puertos/margenes-de-merma.js';

/** Los regímenes de IVA y de ISR que tenía la empresa en una fecha. */
export class RegimenesDeLaEmpresaDrizzle implements RegimenesDeLaEmpresa {
  async regimenesEn(fecha: string): Promise<{ iva: string | null; isr: string | null }> {
    const [fila] = await transaccionEnCurso()
      .select({ iva: datosFiscalesDeEmpresa.regimenIva, isr: datosFiscalesDeEmpresa.regimenIsr })
      .from(datosFiscalesDeEmpresa)
      .where(or(isNull(datosFiscalesDeEmpresa.vigenteDesde), lte(datosFiscalesDeEmpresa.vigenteDesde, fecha)))
      .orderBy(sql`${datosFiscalesDeEmpresa.vigenteDesde} desc nulls last`)
      .limit(1);
    return { iva: fila?.iva ?? null, isr: fila?.isr ?? null };
  }
}
