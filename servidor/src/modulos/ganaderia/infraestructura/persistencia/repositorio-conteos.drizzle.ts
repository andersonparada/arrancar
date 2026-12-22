import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioConteos } from '../../aplicacion/puertos/repositorio-conteos.js';
import type { Conteo, ConteoId } from '../../dominio/conteo.js';
import type { LineaDeConteo } from '../../dominio/diferencias-de-conteo.js';
import { mapeadorDeConteo } from './conteo.mapeador.js';
import { animalesContados, conteos, lineasDeConteo } from './conteos.tablas.js';

/** Las tres tablas tienen seguridad por empresa y por la finca del conteo (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioConteosDrizzle implements RepositorioConteos {
  async buscar(id: ConteoId): Promise<Conteo | null> {
    const [fila] = await transaccionEnCurso().select().from(conteos).where(eq(conteos.id, id.valor));
    return fila ? mapeadorDeConteo.aEntidad(fila) : null;
  }

  async buscarParaActualizar(id: ConteoId): Promise<Conteo | null> {
    const [fila] = await transaccionEnCurso().select().from(conteos).where(eq(conteos.id, id.valor)).for('update');
    return fila ? mapeadorDeConteo.aEntidad(fila) : null;
  }

  async agregar(conteo: Conteo): Promise<void> {
    await transaccionEnCurso().insert(conteos).values(mapeadorDeConteo.aFila(conteo));
  }

  async guardarEstado(conteo: Conteo): Promise<void> {
    const { id, alcance, estado, cerradoEn, anuladoEn, anuladoPor, motivoDeAnulacion } = conteo.instantanea();
    await transaccionEnCurso()
      .update(conteos)
      .set({ alcance, estado, cerradoEn, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(conteos.id, id.valor));
  }

  async lineas(conteoId: ConteoId): Promise<LineaDeConteo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeConteo)
      .where(eq(lineasDeConteo.conteoId, conteoId.valor));
    return filas.map(mapeadorDeConteo.aLinea);
  }

  async reemplazarLineas(conteo: Conteo, lineas: readonly LineaDeConteo[]): Promise<void> {
    const tx = transaccionEnCurso();
    await tx.delete(lineasDeConteo).where(eq(lineasDeConteo.conteoId, conteo.id.valor));
    if (lineas.length === 0) return;
    await tx.insert(lineasDeConteo).values(lineas.map((linea) => mapeadorDeConteo.aFilaDeLinea(conteo, linea)));
  }

  async animalesContados(conteoId: ConteoId): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ animalId: animalesContados.animalId })
      .from(animalesContados)
      .where(eq(animalesContados.conteoId, conteoId.valor));
    return filas.map((fila) => fila.animalId);
  }

  async agregarAnimalContado(conteo: Conteo, animalId: string): Promise<void> {
    const { id, empresaId } = conteo.instantanea();
    await transaccionEnCurso()
      .insert(animalesContados)
      .values({ animalId, conteoId: id.valor, empresaId: empresaId.valor })
      .onConflictDoNothing({ target: [animalesContados.conteoId, animalesContados.animalId] });
  }

  async quitarAnimalContado(conteo: Conteo, animalId: string): Promise<void> {
    await transaccionEnCurso()
      .delete(animalesContados)
      .where(and(eq(animalesContados.conteoId, conteo.id.valor), eq(animalesContados.animalId, animalId)));
  }

  async reemplazarAnimalesContados(conteo: Conteo, animalIds: readonly string[]): Promise<void> {
    const tx = transaccionEnCurso();
    await tx.delete(animalesContados).where(eq(animalesContados.conteoId, conteo.id.valor));
    if (animalIds.length === 0) return;
    const { id, empresaId } = conteo.instantanea();
    await tx
      .insert(animalesContados)
      .values(animalIds.map((animalId) => ({ animalId, conteoId: id.valor, empresaId: empresaId.valor })));
  }
}
