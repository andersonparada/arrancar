import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioCultivos } from '../../aplicacion/puertos/repositorio-cultivos.js';
import type { Cultivo, CultivoId } from '../../dominio/cultivo.js';
import { mapeadorDeCultivo } from './cultivo.mapeador.js';
import { cultivos } from './cultivos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioCultivosDrizzle implements RepositorioCultivos {
  async buscar(id: CultivoId): Promise<Cultivo | null> {
    const [fila] = await transaccionEnCurso().select().from(cultivos).where(eq(cultivos.id, id.valor));
    return fila ? mapeadorDeCultivo.aEntidad(fila) : null;
  }

  async agregar(cultivo: Cultivo): Promise<void> {
    await transaccionEnCurso().insert(cultivos).values(mapeadorDeCultivo.aFila(cultivo));
  }

  async guardar(cultivo: Cultivo): Promise<void> {
    await transaccionEnCurso()
      .update(cultivos)
      .set(mapeadorDeCultivo.aFila(cultivo))
      .where(eq(cultivos.id, cultivo.id.valor));
  }

  async eliminar(id: CultivoId): Promise<void> {
    await transaccionEnCurso().delete(cultivos).where(eq(cultivos.id, id.valor));
  }

  /**
   * Si hay plantaciones o ciclos del cultivo (las labores y demás cuelgan de los ciclos). Los mira todos con
   * `cultivos.cultivo_en_uso`, también los de localidades que el operador no ve.
   */
  async enUso(id: CultivoId): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute<{ en_uso: boolean }>(
      sql`select cultivos.cultivo_en_uso(${id.valor}::uuid) as en_uso`,
    );
    return resultado.rows[0]?.en_uso === true;
  }
}
