import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioConceptosDeCaja } from '../../aplicacion/puertos/repositorio-conceptos-de-caja.js';
import type { ConceptoDeCaja, ConceptoDeCajaId } from '../../dominio/concepto-de-caja.js';
import { mapeadorDeConceptoDeCaja } from './concepto-de-caja.mapeador.js';
import { conceptosDeCaja } from './catalogos-de-caja.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioConceptosDeCajaDrizzle implements RepositorioConceptosDeCaja {
  async buscar(id: ConceptoDeCajaId): Promise<ConceptoDeCaja | null> {
    const [fila] = await transaccionEnCurso().select().from(conceptosDeCaja).where(eq(conceptosDeCaja.id, id.valor));
    return fila ? mapeadorDeConceptoDeCaja.aEntidad(fila) : null;
  }

  async agregar(conceptoDeCaja: ConceptoDeCaja): Promise<void> {
    await transaccionEnCurso().insert(conceptosDeCaja).values(mapeadorDeConceptoDeCaja.aFila(conceptoDeCaja));
  }

  async guardar(conceptoDeCaja: ConceptoDeCaja): Promise<void> {
    await transaccionEnCurso()
      .update(conceptosDeCaja)
      .set(mapeadorDeConceptoDeCaja.aFila(conceptoDeCaja))
      .where(eq(conceptosDeCaja.id, conceptoDeCaja.id.valor));
  }

  async eliminar(conceptoDeCaja: ConceptoDeCaja): Promise<void> {
    await transaccionEnCurso().delete(conceptosDeCaja).where(eq(conceptosDeCaja.id, conceptoDeCaja.id.valor));
  }

  async hayAlguno(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ id: conceptosDeCaja.id }).from(conceptosDeCaja).limit(1);
    return fila !== undefined;
  }

  async sembrar(conceptos: readonly ConceptoDeCaja[]): Promise<void> {
    const filas = conceptos.map((concepto) => mapeadorDeConceptoDeCaja.aFila(concepto));
    await transaccionEnCurso().insert(conceptosDeCaja).values(filas).onConflictDoNothing();
  }
}
