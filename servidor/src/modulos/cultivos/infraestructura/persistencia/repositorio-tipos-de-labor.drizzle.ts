import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioTiposDeLabor } from '../../aplicacion/puertos/repositorio-tipos-de-labor.js';
import type { TipoDeLabor, TipoDeLaborId } from '../../dominio/tipo-de-labor.js';
import { mapeadorDeTipoDeLabor } from './tipo-de-labor.mapeador.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioTiposDeLaborDrizzle implements RepositorioTiposDeLabor {
  async buscar(id: TipoDeLaborId): Promise<TipoDeLabor | null> {
    const [fila] = await transaccionEnCurso().select().from(tiposDeLabor).where(eq(tiposDeLabor.id, id.valor));
    return fila ? mapeadorDeTipoDeLabor.aEntidad(fila) : null;
  }

  async agregar(tipoDeLabor: TipoDeLabor): Promise<void> {
    await transaccionEnCurso().insert(tiposDeLabor).values(mapeadorDeTipoDeLabor.aFila(tipoDeLabor));
  }

  async guardar(tipoDeLabor: TipoDeLabor): Promise<void> {
    await transaccionEnCurso()
      .update(tiposDeLabor)
      .set(mapeadorDeTipoDeLabor.aFila(tipoDeLabor))
      .where(eq(tiposDeLabor.id, tipoDeLabor.id.valor));
  }

  async eliminar(id: TipoDeLaborId): Promise<void> {
    await transaccionEnCurso().delete(tiposDeLabor).where(eq(tiposDeLabor.id, id.valor));
  }

  async enUso(): Promise<boolean> {
    // Las tablas que lo usan llegan en CU-2 y CU-3; allí se suma la comprobación.
    return false;
  }
}
