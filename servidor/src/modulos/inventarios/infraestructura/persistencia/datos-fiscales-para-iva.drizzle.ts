import { isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { DatosFiscalesParaIva } from '../../aplicacion/puertos/entorno-de-ajustes.js';

/** El régimen de IVA que tenía la empresa en la fecha del hecho: la vigencia más reciente que no pase de ese día. */
export class DatosFiscalesParaIvaDrizzle implements DatosFiscalesParaIva {
  async regimenDeIvaEn(fecha: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ regimenIva: datosFiscalesDeEmpresa.regimenIva })
      .from(datosFiscalesDeEmpresa)
      .where(or(isNull(datosFiscalesDeEmpresa.vigenteDesde), lte(datosFiscalesDeEmpresa.vigenteDesde, fecha)))
      .orderBy(sql`${datosFiscalesDeEmpresa.vigenteDesde} desc nulls last`)
      .limit(1);
    return fila?.regimenIva ?? null;
  }
}
