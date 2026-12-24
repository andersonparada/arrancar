import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeLabores } from '../../aplicacion/puertos/labores.js';
import type { Labor, LaborId } from '../../dominio/labor.js';
import { mapeadorDeLabor } from './labor.mapeador.js';
import { labores } from './labores.tablas.js';
import { trabajadoresDeLabor } from './trabajadores-de-labor.tablas.js';

/** Las tablas tienen seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeLaboresDrizzle implements RepositorioDeLabores {
  async buscarBloqueando(id: LaborId): Promise<Labor | null> {
    const bd = transaccionEnCurso();
    const [fila] = await bd.select().from(labores).where(eq(labores.id, id.valor)).for('update');
    if (!fila) return null;
    const trabajadores = await bd
      .select()
      .from(trabajadoresDeLabor)
      .where(and(eq(trabajadoresDeLabor.laborId, fila.id), eq(trabajadoresDeLabor.vigente, true)));
    return mapeadorDeLabor.aEntidad(fila, trabajadores);
  }

  async agregar(labor: Labor): Promise<void> {
    const bd = transaccionEnCurso();
    await bd.insert(labores).values(mapeadorDeLabor.aFila(labor));
    const detalle = mapeadorDeLabor.trabajadoresAFilas(labor);
    if (detalle.length > 0) await bd.insert(trabajadoresDeLabor).values(detalle);
  }

  /** Solo la anulación cambia: la fecha contable, el motivo y quién y cuándo (que pone la transacción). */
  async guardarAnulacion(labor: Labor): Promise<void> {
    const { id, estado, anulacion } = labor.instantanea();
    await transaccionEnCurso()
      .update(labores)
      .set({
        estado,
        fechaDeAnulacion: anulacion?.fecha ?? null,
        motivoDeAnulacion: anulacion?.motivo ?? null,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(labores.id, id.valor));
  }
}
