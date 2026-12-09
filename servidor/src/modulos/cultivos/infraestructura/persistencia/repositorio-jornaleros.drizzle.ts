import { eq, sql } from 'drizzle-orm';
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

  /**
   * Si hay registros que lo usan, también en localidades que el operador no ve (`cultivos.jornalero_en_uso`).
   */
  async enUso(id: JornaleroId): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute<{ en_uso: boolean }>(
      sql`select cultivos.jornalero_en_uso(${id.valor}::uuid) as en_uso`,
    );
    return resultado.rows[0]?.en_uso === true;
  }
}
