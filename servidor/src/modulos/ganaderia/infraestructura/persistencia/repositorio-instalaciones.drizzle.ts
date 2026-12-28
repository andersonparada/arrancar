import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioInstalaciones } from '../../aplicacion/puertos/repositorio-instalaciones.js';
import type { Instalacion, InstalacionId } from '../../dominio/instalacion.js';
import { mapeadorDeInstalacion } from './instalacion.mapeador.js';
import { instalaciones } from './instalaciones.tablas.js';

/** La tabla tiene seguridad por empresa y por finca (RLS): ninguna consulta necesita filtrar. */
export class RepositorioInstalacionesDrizzle implements RepositorioInstalaciones {
  async buscar(id: InstalacionId): Promise<Instalacion | null> {
    const [fila] = await transaccionEnCurso().select().from(instalaciones).where(eq(instalaciones.id, id.valor));
    return fila ? mapeadorDeInstalacion.aEntidad(fila) : null;
  }

  async agregar(instalacion: Instalacion): Promise<void> {
    await transaccionEnCurso().insert(instalaciones).values(mapeadorDeInstalacion.aFila(instalacion));
  }

  async guardar(instalacion: Instalacion): Promise<void> {
    await transaccionEnCurso()
      .update(instalaciones)
      .set(mapeadorDeInstalacion.aFila(instalacion))
      .where(eq(instalaciones.id, instalacion.id.valor));
  }

  async eliminar(instalacion: Instalacion): Promise<void> {
    await transaccionEnCurso().delete(instalaciones).where(eq(instalaciones.id, instalacion.id.valor));
  }
}
