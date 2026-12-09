import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioEstablecimientos } from '../../aplicacion/puertos/repositorio-establecimientos.js';
import type { Establecimiento, EstablecimientoId } from '../../dominio/establecimiento.js';
import { mapeadorDeEstablecimiento } from './establecimiento.mapeador.js';
import { establecimientos } from './establecimientos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioEstablecimientosDrizzle implements RepositorioEstablecimientos {
  async buscar(id: EstablecimientoId): Promise<Establecimiento | null> {
    const [fila] = await transaccionEnCurso().select().from(establecimientos).where(eq(establecimientos.id, id.valor));
    return fila ? mapeadorDeEstablecimiento.aEntidad(fila) : null;
  }

  async agregar(establecimiento: Establecimiento): Promise<void> {
    await transaccionEnCurso().insert(establecimientos).values(mapeadorDeEstablecimiento.aFila(establecimiento));
  }

  async guardar(establecimiento: Establecimiento): Promise<void> {
    await transaccionEnCurso()
      .update(establecimientos)
      .set(mapeadorDeEstablecimiento.aFila(establecimiento))
      .where(eq(establecimientos.id, establecimiento.id.valor));
  }

  async eliminar(establecimiento: Establecimiento): Promise<void> {
    await transaccionEnCurso().delete(establecimientos).where(eq(establecimientos.id, establecimiento.id.valor));
  }
}
