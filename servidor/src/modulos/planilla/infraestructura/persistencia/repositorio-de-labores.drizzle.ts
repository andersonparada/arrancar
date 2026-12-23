import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeLabores } from '../../aplicacion/puertos/puertos-de-labores.js';
import type { FormaDeLabor, FormaDeLaborId } from '../../dominio/forma-de-labor.js';
import type { Labor, LaborId } from '../../dominio/labor.js';
import { filaDeForma, filaDeLabor, formaDe, laborDe } from './labor.mapeador.js';
import { formasDeLabor, labores } from './labores.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeLaboresDrizzle implements RepositorioDeLabores {
  async buscar(id: LaborId): Promise<Labor | null> {
    const [fila] = await transaccionEnCurso().select().from(labores).where(eq(labores.id, id.valor));
    return fila ? laborDe(fila) : null;
  }

  async bloquear(id: LaborId): Promise<Labor | null> {
    const [fila] = await transaccionEnCurso().select().from(labores).where(eq(labores.id, id.valor)).for('update');
    return fila ? laborDe(fila) : null;
  }

  async agregar(labor: Labor): Promise<void> {
    await transaccionEnCurso().insert(labores).values(filaDeLabor(labor));
  }

  async guardar(labor: Labor): Promise<void> {
    await transaccionEnCurso().update(labores).set(filaDeLabor(labor)).where(eq(labores.id, labor.id.valor));
  }

  async eliminar(labor: Labor): Promise<void> {
    await transaccionEnCurso().delete(labores).where(eq(labores.id, labor.id.valor));
  }

  async formasDe(id: LaborId): Promise<FormaDeLabor[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(formasDeLabor)
      .where(eq(formasDeLabor.laborId, id.valor))
      .orderBy(asc(formasDeLabor.creadoEn));
    return filas.map(formaDe);
  }

  async buscarForma(id: FormaDeLaborId): Promise<FormaDeLabor | null> {
    const [fila] = await transaccionEnCurso().select().from(formasDeLabor).where(eq(formasDeLabor.id, id.valor));
    return fila ? formaDe(fila) : null;
  }

  async bloquearForma(id: FormaDeLaborId): Promise<FormaDeLabor | null> {
    const consulta = transaccionEnCurso().select().from(formasDeLabor).where(eq(formasDeLabor.id, id.valor));
    const [fila] = await consulta.for('update');
    return fila ? formaDe(fila) : null;
  }

  async agregarForma(forma: FormaDeLabor): Promise<void> {
    await transaccionEnCurso().insert(formasDeLabor).values(filaDeForma(forma));
  }

  async guardarForma(forma: FormaDeLabor): Promise<void> {
    await transaccionEnCurso()
      .update(formasDeLabor)
      .set(filaDeForma(forma))
      .where(eq(formasDeLabor.id, forma.id.valor));
  }

  async eliminarForma(forma: FormaDeLabor): Promise<void> {
    await transaccionEnCurso().delete(formasDeLabor).where(eq(formasDeLabor.id, forma.id.valor));
  }

  async quitarPredeterminada(id: LaborId): Promise<void> {
    await transaccionEnCurso()
      .update(formasDeLabor)
      .set({ predeterminada: false })
      .where(eq(formasDeLabor.laborId, id.valor));
  }
}
