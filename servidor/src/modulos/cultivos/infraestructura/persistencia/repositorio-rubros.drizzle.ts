import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioRubros } from '../../aplicacion/puertos/repositorio-rubros.js';
import type { Rubro, RubroId } from '../../dominio/rubro.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';
import { mapeadorDeRubro } from './rubro.mapeador.js';
import { rubros } from './rubros.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioRubrosDrizzle implements RepositorioRubros {
  async buscar(id: RubroId): Promise<Rubro | null> {
    const [fila] = await transaccionEnCurso().select().from(rubros).where(eq(rubros.id, id.valor));
    return fila ? mapeadorDeRubro.aEntidad(fila) : null;
  }

  async agregar(rubro: Rubro): Promise<void> {
    await transaccionEnCurso().insert(rubros).values(mapeadorDeRubro.aFila(rubro));
  }

  async guardar(rubro: Rubro): Promise<void> {
    await transaccionEnCurso().update(rubros).set(mapeadorDeRubro.aFila(rubro)).where(eq(rubros.id, rubro.id.valor));
  }

  async eliminar(id: RubroId): Promise<void> {
    await transaccionEnCurso().delete(rubros).where(eq(rubros.id, id.valor));
  }

  async enUso(id: RubroId): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: tiposDeLabor.id })
      .from(tiposDeLabor)
      .where(eq(tiposDeLabor.rubroId, id.valor))
      .limit(1);
    return fila !== undefined;
  }
}
