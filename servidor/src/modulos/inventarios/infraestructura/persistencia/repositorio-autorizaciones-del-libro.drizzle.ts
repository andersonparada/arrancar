import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioAutorizacionesDelLibro } from '../../aplicacion/puertos/repositorio-autorizaciones-del-libro.js';
import type { AutorizacionDelLibro, AutorizacionDelLibroId } from '../../dominio/autorizacion-del-libro.js';
import { mapeadorDeAutorizacionDelLibro } from './autorizacion-del-libro.mapeador.js';
import { autorizacionesDelLibro } from './autorizaciones-del-libro.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioAutorizacionesDelLibroDrizzle implements RepositorioAutorizacionesDelLibro {
  async buscar(id: AutorizacionDelLibroId): Promise<AutorizacionDelLibro | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(autorizacionesDelLibro)
      .where(eq(autorizacionesDelLibro.id, id.valor));
    return fila ? mapeadorDeAutorizacionDelLibro.aEntidad(fila) : null;
  }

  async agregar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    await transaccionEnCurso()
      .insert(autorizacionesDelLibro)
      .values(mapeadorDeAutorizacionDelLibro.aFila(autorizacionDelLibro));
  }

  async guardar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    await transaccionEnCurso()
      .update(autorizacionesDelLibro)
      .set(mapeadorDeAutorizacionDelLibro.aFila(autorizacionDelLibro))
      .where(eq(autorizacionesDelLibro.id, autorizacionDelLibro.id.valor));
  }

  async eliminar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void> {
    await transaccionEnCurso()
      .delete(autorizacionesDelLibro)
      .where(eq(autorizacionesDelLibro.id, autorizacionDelLibro.id.valor));
  }
}
