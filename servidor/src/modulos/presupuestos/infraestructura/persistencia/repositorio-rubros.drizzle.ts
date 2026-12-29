import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioRubros } from '../../aplicacion/puertos/repositorio-rubros.js';
import type { Rubro, RubroId } from '../../dominio/rubro.js';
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
    // El `id` y la empresa no se actualizan: la base no le da ese privilegio a la aplicación.
    const { id, empresaId, ...datos } = mapeadorDeRubro.aFila(rubro);
    await transaccionEnCurso().update(rubros).set(datos).where(eq(rubros.id, rubro.id.valor));
  }
}
