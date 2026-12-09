import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioFiestasLocales } from '../../aplicacion/puertos/repositorio-fiestas-locales.js';
import type { FiestaLocal, FiestaLocalId } from '../../dominio/fiesta-local.js';
import { mapeadorDeFiestaLocal } from './fiesta-local.mapeador.js';
import { fiestasLocales } from './fiestas-locales.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioFiestasLocalesDrizzle implements RepositorioFiestasLocales {
  async buscar(id: FiestaLocalId): Promise<FiestaLocal | null> {
    const [fila] = await transaccionEnCurso().select().from(fiestasLocales).where(eq(fiestasLocales.id, id.valor));
    return fila ? mapeadorDeFiestaLocal.aEntidad(fila) : null;
  }

  async agregar(fiestaLocal: FiestaLocal): Promise<void> {
    await transaccionEnCurso().insert(fiestasLocales).values(mapeadorDeFiestaLocal.aFila(fiestaLocal));
  }

  async guardar(fiestaLocal: FiestaLocal): Promise<void> {
    await transaccionEnCurso()
      .update(fiestasLocales)
      .set(mapeadorDeFiestaLocal.aFila(fiestaLocal))
      .where(eq(fiestasLocales.id, fiestaLocal.id.valor));
  }

  async eliminar(fiestaLocal: FiestaLocal): Promise<void> {
    await transaccionEnCurso().delete(fiestasLocales).where(eq(fiestasLocales.id, fiestaLocal.id.valor));
  }
}
