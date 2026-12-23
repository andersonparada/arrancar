import { count, eq, inArray, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioConceptos } from '../../aplicacion/puertos/repositorio-conceptos.js';
import type { Referencia } from '../../dominio/ciclos-de-conceptos.js';
import type { Concepto, ConceptoId } from '../../dominio/concepto.js';
import { leerArbolDeFormula } from './arbol-de-formula.esquema.js';
import { referenciasDeFormulas, type ConceptoConFormula } from '../../dominio/formula/referencias-de-formulas.js';
import { devuelveDescuento } from '../../dominio/naturalezas.js';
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

  async identidades() {
    return transaccionEnCurso()
      .select({ claveDeSistema: conceptos.claveDeSistema, codigo: conceptos.codigo, nombre: conceptos.nombre })
      .from(conceptos);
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

  async idsPorCodigo(codigos: readonly string[]): Promise<Map<string, string>> {
    if (codigos.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id, codigo: conceptos.codigo })
      .from(conceptos)
      .where(inArray(conceptos.codigo, [...codigos]));
    return new Map(filas.map(({ id, codigo }) => [codigo, id]));
  }

  async algunoDevuelveDescuento(ids: readonly string[]): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ naturaleza: conceptos.naturaleza })
      .from(conceptos)
      .where(inArray(conceptos.id, [...ids]));
    return filas.some(({ naturaleza }) => devuelveDescuento(naturaleza));
  }

  async referencias(): Promise<Referencia[]> {
    const filas = await transaccionEnCurso()
      .select({ concepto: conceptosBase.conceptoId, base: conceptosBase.conceptoBaseId })
      .from(conceptosBase);
    return [...filas, ...(await this.referenciasDeFormulas())];
  }

  async esBaseDeOtro(id: ConceptoId): Promise<boolean> {
    return (await this.referencias()).some(({ base }) => base === id.valor);
  }

  async esUsadoEnFormulas(id: ConceptoId): Promise<boolean> {
    return (await this.referenciasDeFormulas()).some(({ base }) => base === id.valor);
  }

  private async referenciasDeFormulas(): Promise<Referencia[]> {
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id, codigo: conceptos.codigo, formula: conceptos.formula })
      .from(conceptos);
    const todos: ConceptoConFormula[] = filas.map(({ formula, ...resto }) => ({
      ...resto,
      formula: formula === null ? null : leerArbolDeFormula(formula),
    }));
    return referenciasDeFormulas(todos);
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
