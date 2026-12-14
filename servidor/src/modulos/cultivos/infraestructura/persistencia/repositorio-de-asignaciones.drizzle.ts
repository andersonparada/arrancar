import { eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';
import type { Asignacion, AsignacionId } from '../../dominio/asignacion.js';
import { mapeadorDeAsignacion } from './asignacion.mapeador.js';
import { asignaciones } from './asignaciones.tablas.js';

/** La tabla tiene seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeAsignacionesDrizzle implements RepositorioDeAsignaciones {
  async buscarBloqueando(id: AsignacionId): Promise<Asignacion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(asignaciones)
      .where(eq(asignaciones.id, id.valor))
      .for('update');
    return fila ? mapeadorDeAsignacion.aEntidad(fila) : null;
  }

  async agregar(asignacion: Asignacion): Promise<void> {
    await transaccionEnCurso().insert(asignaciones).values(mapeadorDeAsignacion.aFila(asignacion));
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(asignacion: Asignacion): Promise<void> {
    const { id, estado, anulacion } = asignacion.instantanea();
    await transaccionEnCurso()
      .update(asignaciones)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(asignaciones.id, id.valor));
  }
}
