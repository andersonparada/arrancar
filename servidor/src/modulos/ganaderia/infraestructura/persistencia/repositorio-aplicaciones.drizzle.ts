import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AplicacionGuardada, RepositorioAplicaciones } from '../../aplicacion/puertos/repositorio-aplicaciones.js';
import type { AplicacionSanitaria, AplicacionSanitariaId } from '../../dominio/aplicacion-sanitaria.js';
import { mapeadorDeAplicacion } from './aplicacion-sanitaria.mapeador.js';
import { aplicaciones } from './aplicaciones.tablas.js';

/**
 * La tabla tiene seguridad por empresa y por la finca del animal (RLS de padre): ninguna consulta necesita filtrar por
 * ellas.
 */
export class RepositorioAplicacionesDrizzle implements RepositorioAplicaciones {
  async buscar(id: AplicacionSanitariaId): Promise<AplicacionSanitaria | null> {
    const [fila] = await transaccionEnCurso().select().from(aplicaciones).where(eq(aplicaciones.id, id.valor));
    return fila ? mapeadorDeAplicacion.aEntidad(fila) : null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<AplicacionGuardada | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(aplicaciones)
      .where(eq(aplicaciones.claveDeCaptura, claveDeCaptura));
    return fila ? { aplicacion: mapeadorDeAplicacion.aEntidad(fila), registradaPor: fila.creadoPor } : null;
  }

  /** `on conflict do nothing` no aborta la transacción: quien llama decide si fue un reintento. */
  async agregar(aplicacion: AplicacionSanitaria): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(aplicaciones)
      .values(mapeadorDeAplicacion.aFila(aplicacion))
      .onConflictDoNothing()
      .returning({ id: aplicaciones.id });
    return filas.length > 0;
  }

  async guardarDescarga(aplicacion: AplicacionSanitaria): Promise<void> {
    const { id, documentoDeInventarioId } = aplicacion.instantanea();
    await transaccionEnCurso()
      .update(aplicaciones)
      .set({ documentoDeInventarioId })
      .where(eq(aplicaciones.id, id.valor));
  }

  async guardarAnulacion(aplicacion: AplicacionSanitaria): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = aplicacion.instantanea();
    await transaccionEnCurso()
      .update(aplicaciones)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(aplicaciones.id, id.valor));
  }

  async eliminar(aplicacion: AplicacionSanitaria): Promise<void> {
    await transaccionEnCurso().delete(aplicaciones).where(eq(aplicaciones.id, aplicacion.id.valor));
  }
}
