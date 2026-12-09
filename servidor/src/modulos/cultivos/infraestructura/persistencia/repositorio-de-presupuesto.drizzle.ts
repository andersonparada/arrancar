import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDePresupuesto } from '../../aplicacion/puertos/presupuesto.js';
import type { RenglonDePresupuesto, RenglonDePresupuestoId } from '../../dominio/renglon-de-presupuesto.js';
import { renglonesDePresupuesto } from './presupuesto.tablas.js';
import { mapeadorDeRenglon } from './renglon-de-presupuesto.mapeador.js';

/** La tabla tiene seguridad por empresa y localidad (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDePresupuestoDrizzle implements RepositorioDePresupuesto {
  async buscar(id: RenglonDePresupuestoId): Promise<RenglonDePresupuesto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(renglonesDePresupuesto)
      .where(eq(renglonesDePresupuesto.id, id.valor));
    return fila ? mapeadorDeRenglon.aEntidad(fila) : null;
  }

  async agregar(renglones: readonly RenglonDePresupuesto[]): Promise<void> {
    if (renglones.length === 0) return;
    await transaccionEnCurso()
      .insert(renglonesDePresupuesto)
      .values(renglones.map((renglon) => mapeadorDeRenglon.aFila(renglon)));
  }

  async guardar(renglon: RenglonDePresupuesto): Promise<void> {
    const { id: _id, empresaId: _e, cicloId: _c, localidadId: _l, ...cambios } = mapeadorDeRenglon.aFila(renglon);
    await transaccionEnCurso()
      .update(renglonesDePresupuesto)
      .set(cambios)
      .where(eq(renglonesDePresupuesto.id, renglon.id.valor));
  }

  async eliminar(id: RenglonDePresupuestoId): Promise<void> {
    await transaccionEnCurso().delete(renglonesDePresupuesto).where(eq(renglonesDePresupuesto.id, id.valor));
  }

  async deCiclo(cicloId: string): Promise<RenglonDePresupuesto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(renglonesDePresupuesto)
      .where(eq(renglonesDePresupuesto.cicloId, cicloId))
      .orderBy(asc(renglonesDePresupuesto.mes), asc(renglonesDePresupuesto.concepto));
    return filas.map(mapeadorDeRenglon.aEntidad);
  }
}
