import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioFierros } from '../../aplicacion/puertos/repositorio-fierros.js';
import type { Fierro, FierroId } from '../../dominio/fierro.js';
import { mapeadorDeFierro } from './fierro.mapeador.js';
import { fierros } from './fierros.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioFierrosDrizzle implements RepositorioFierros {
  async buscar(id: FierroId): Promise<Fierro | null> {
    const [fila] = await transaccionEnCurso().select().from(fierros).where(eq(fierros.id, id.valor));
    return fila ? mapeadorDeFierro.aEntidad(fila) : null;
  }

  async buscarBloqueando(id: FierroId): Promise<Fierro | null> {
    const [fila] = await transaccionEnCurso().select().from(fierros).where(eq(fierros.id, id.valor)).for('update');
    return fila ? mapeadorDeFierro.aEntidad(fila) : null;
  }

  async agregar(fierro: Fierro): Promise<void> {
    await transaccionEnCurso().insert(fierros).values(mapeadorDeFierro.aFila(fierro));
  }

  async guardar(fierro: Fierro): Promise<void> {
    await transaccionEnCurso()
      .update(fierros)
      .set(mapeadorDeFierro.aFila(fierro))
      .where(eq(fierros.id, fierro.id.valor));
  }

  async eliminar(fierro: Fierro): Promise<void> {
    await transaccionEnCurso().delete(fierros).where(eq(fierros.id, fierro.id.valor));
  }
}
