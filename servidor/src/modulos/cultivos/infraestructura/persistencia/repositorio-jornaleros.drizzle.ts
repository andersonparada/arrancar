import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioJornaleros } from '../../aplicacion/puertos/repositorio-jornaleros.js';
import type { Jornalero, JornaleroId } from '../../dominio/jornalero.js';
import { mapeadorDeJornalero } from './jornalero.mapeador.js';
import { jornaleros } from './jornaleros.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioJornalerosDrizzle implements RepositorioJornaleros {
  async buscar(id: JornaleroId): Promise<Jornalero | null> {
    const [fila] = await transaccionEnCurso().select().from(jornaleros).where(eq(jornaleros.id, id.valor));
    return fila ? mapeadorDeJornalero.aEntidad(fila) : null;
  }

  async agregar(jornalero: Jornalero): Promise<void> {
    await transaccionEnCurso().insert(jornaleros).values(mapeadorDeJornalero.aFila(jornalero));
  }

  async guardar(jornalero: Jornalero): Promise<void> {
    await transaccionEnCurso()
      .update(jornaleros)
      .set(mapeadorDeJornalero.aFila(jornalero))
      .where(eq(jornaleros.id, jornalero.id.valor));
  }

  async eliminar(id: JornaleroId): Promise<void> {
    await transaccionEnCurso().delete(jornaleros).where(eq(jornaleros.id, id.valor));
  }

  async enUso(): Promise<boolean> {
    // Las tablas que lo usan llegan en CU-2 y CU-3; allí se suma la comprobación.
    return false;
  }
}
