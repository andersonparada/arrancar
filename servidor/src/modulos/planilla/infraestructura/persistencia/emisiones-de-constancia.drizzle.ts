import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EmisionDeConstancia, EmisionesDeConstancia } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { emisionesDeConstancia } from './emisiones-de-constancia.tablas.js';

/** Guarda en `planilla.emisiones_de_constancia` la primera emisión de cada constancia y cuenta las impresiones. */
export class EmisionesDeConstanciaDrizzle implements EmisionesDeConstancia {
  async registrarImpresion(reciboId: string, versionActual: number): Promise<EmisionDeConstancia> {
    const [fila] = await transaccionEnCurso()
      .insert(emisionesDeConstancia)
      .values({ reciboId, versionDelTexto: versionActual })
      .onConflictDoUpdate({
        target: emisionesDeConstancia.reciboId,
        set: { impresiones: sql`${emisionesDeConstancia.impresiones} + 1` },
      })
      .returning({
        versionDelTexto: emisionesDeConstancia.versionDelTexto,
        impresiones: emisionesDeConstancia.impresiones,
        primeraEmision: sql<string>`to_char(${emisionesDeConstancia.primeraEmisionEn} at time zone 'America/Guatemala', 'YYYY-MM-DD')`,
      });
    if (fila === undefined) throw new Error('La emisión de la constancia no se registró.');
    return fila;
  }
}
