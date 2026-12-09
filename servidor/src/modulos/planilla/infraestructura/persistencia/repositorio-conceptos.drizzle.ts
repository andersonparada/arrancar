import { count, eq, inArray, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioConceptos } from '../../aplicacion/puertos/repositorio-conceptos.js';
import type { Referencia } from '../../dominio/ciclos-de-conceptos.js';
import type { Concepto, ConceptoId } from '../../dominio/concepto.js';
import { mapeadorDeConcepto } from './concepto.mapeador.js';
import { conceptosBase } from './conceptos-base.tablas.js';
import { conceptos } from './conceptos.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioConceptosDrizzle implements RepositorioConceptos {
  async buscar(id: ConceptoId): Promise<Concepto | null> {
    const [fila] = await transaccionEnCurso().select().from(conceptos).where(eq(conceptos.id, id.valor));
    if (!fila) return null;
    return mapeadorDeConcepto.aEntidad(fila, await this.basesDe(id.valor));
  }

  async agregar(concepto: Concepto): Promise<void> {
    await transaccionEnCurso().insert(conceptos).values(mapeadorDeConcepto.aFila(concepto));
    await this.reemplazarBases(concepto);
  }

  async guardar(concepto: Concepto): Promise<void> {
    await transaccionEnCurso()
      .update(conceptos)
      .set(mapeadorDeConcepto.aFila(concepto))
      .where(eq(conceptos.id, concepto.id.valor));
    await this.reemplazarBases(concepto);
  }

  async eliminar(concepto: Concepto): Promise<void> {
    await transaccionEnCurso().delete(conceptos).where(eq(conceptos.id, concepto.id.valor));
  }

  async sembrar(nuevos: readonly Concepto[]): Promise<void> {
    if (nuevos.length === 0) return;
    const filas = nuevos.map((concepto) => mapeadorDeConcepto.aFila(concepto));
    await transaccionEnCurso().insert(conceptos).values(filas).onConflictDoNothing();
  }

  async contarDeSistema(): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cantidad: count() })
      .from(conceptos)
      .where(isNotNull(conceptos.claveDeSistema));
    return fila?.cantidad ?? 0;
  }

  async contar(): Promise<number> {
    const [fila] = await transaccionEnCurso().select({ cantidad: count() }).from(conceptos);
    return fila?.cantidad ?? 0;
  }

  async existenTodos(ids: readonly string[]): Promise<boolean> {
    const unicos = [...new Set(ids)];
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id })
      .from(conceptos)
      .where(inArray(conceptos.id, unicos));
    return filas.length === unicos.length;
  }

  async referencias(): Promise<Referencia[]> {
    const filas = await transaccionEnCurso()
      .select({ concepto: conceptosBase.conceptoId, base: conceptosBase.conceptoBaseId })
      .from(conceptosBase);
    return filas;
  }

  async esBaseDeOtro(id: ConceptoId): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptosBase.conceptoId })
      .from(conceptosBase)
      .where(eq(conceptosBase.conceptoBaseId, id.valor))
      .limit(1);
    return fila !== undefined;
  }

  private async basesDe(conceptoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: conceptosBase.conceptoBaseId })
      .from(conceptosBase)
      .where(eq(conceptosBase.conceptoId, conceptoId));
    return filas.map(({ id }) => id);
  }

  /** Las bases del concepto son las que tiene la entidad: se borran las anteriores y se escriben las actuales. */
  private async reemplazarBases(concepto: Concepto): Promise<void> {
    const { id, empresaId, conceptosBaseIds } = concepto.instantanea();
    await transaccionEnCurso().delete(conceptosBase).where(eq(conceptosBase.conceptoId, id.valor));
    if (conceptosBaseIds.length === 0) return;
    await transaccionEnCurso()
      .insert(conceptosBase)
      .values(
        [...new Set(conceptosBaseIds)].map((base) => ({
          empresaId: empresaId.valor,
          conceptoId: id.valor,
          conceptoBaseId: base,
        })),
      );
  }
}
