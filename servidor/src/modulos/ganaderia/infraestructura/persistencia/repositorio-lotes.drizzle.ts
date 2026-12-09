import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioLotes } from '../../aplicacion/puertos/repositorio-lotes.js';
import type { Lote, LoteId } from '../../dominio/lote.js';
import { mapeadorDeLote } from './lote.mapeador.js';
import { lotes } from './lotes.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioLotesDrizzle implements RepositorioLotes {
  async buscar(id: LoteId): Promise<Lote | null> {
    const [fila] = await transaccionEnCurso().select().from(lotes).where(eq(lotes.id, id.valor));
    return fila ? mapeadorDeLote.aEntidad(fila) : null;
  }

  async agregar(lote: Lote): Promise<void> {
    await transaccionEnCurso().insert(lotes).values(mapeadorDeLote.aFila(lote));
  }

  async guardar(lote: Lote): Promise<void> {
    await transaccionEnCurso().update(lotes).set(mapeadorDeLote.aFila(lote)).where(eq(lotes.id, lote.id.valor));
  }

  async eliminar(lote: Lote): Promise<void> {
    await transaccionEnCurso().delete(lotes).where(eq(lotes.id, lote.id.valor));
  }
}
