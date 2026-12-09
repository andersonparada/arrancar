import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioCultivos } from '../../aplicacion/puertos/repositorio-cultivos.js';
import type { Cultivo, CultivoId } from '../../dominio/cultivo.js';
import { mapeadorDeCultivo } from './cultivo.mapeador.js';
import { ciclos } from './ciclos.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';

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

  /** Si hay plantaciones o ciclos del cultivo (las labores y demás cuelgan de los ciclos). */
  async enUso(id: CultivoId): Promise<boolean> {
    const [deCiclo] = await transaccionEnCurso()
      .select({ id: ciclos.id })
      .from(ciclos)
      .where(eq(ciclos.cultivoId, id.valor))
      .limit(1);
    const [dePlantacion] = await transaccionEnCurso()
      .select({ id: plantaciones.id })
      .from(plantaciones)
      .where(eq(plantaciones.cultivoId, id.valor))
      .limit(1);
    return deCiclo !== undefined || dePlantacion !== undefined;
  }
}
