import { and, eq } from 'drizzle-orm';
import {
  transaccionEnCurso,
  contextoEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CatalogoDeCaja, ConceptoDeCaja, MedioDeCaja } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import { conceptosDeCaja, mediosDePago } from './catalogos-de-caja.tablas.js';

const CONCEPTO_DE_TRANSITO = 'Efectivo en tránsito';

/** Los medios y conceptos de la empresa (RLS por empresa). */
export class CatalogoDeCajaDrizzle implements CatalogoDeCaja {
  async medio(id: string): Promise<MedioDeCaja | null> {
    const [fila] = await transaccionEnCurso().select().from(mediosDePago).where(eq(mediosDePago.id, id));
    if (!fila) return null;
    const clase = fila.esEfectivo ? 'efectivo' : fila.claveDeSistema === 'cheque' ? 'cheque' : 'otro';
    return { id: fila.id, clase, activo: fila.activo };
  }

  async concepto(id: string): Promise<ConceptoDeCaja | null> {
    const [fila] = await transaccionEnCurso().select().from(conceptosDeCaja).where(eq(conceptosDeCaja.id, id));
    return fila ? { id: fila.id, tipo: fila.tipo, activo: fila.activo } : null;
  }

  async conceptoDeTransito(): Promise<string> {
    const existente = await this.buscarConceptoDeTransito();
    if (existente) return existente;
    await transaccionEnCurso()
      .insert(conceptosDeCaja)
      .values({ empresaId: contextoEnCurso().empresaId, nombre: CONCEPTO_DE_TRANSITO, tipo: 'ingreso' })
      .onConflictDoNothing();
    return (await this.buscarConceptoDeTransito())!;
  }

  private async buscarConceptoDeTransito(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptosDeCaja.id })
      .from(conceptosDeCaja)
      .where(and(eq(conceptosDeCaja.nombre, CONCEPTO_DE_TRANSITO), eq(conceptosDeCaja.tipo, 'ingreso')));
    return fila?.id ?? null;
  }
}
