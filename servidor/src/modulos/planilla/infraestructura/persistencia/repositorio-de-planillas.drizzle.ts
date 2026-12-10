import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDePlanillas } from '../../aplicacion/puertos/puertos-de-planillas.js';
import type { Planilla, PlanillaId } from '../../dominio/planilla.js';
import { novedades } from './novedades.tablas.js';
import { mapeadorDePlanilla } from './planilla.mapeador.js';
import { planillas } from './planillas.tablas.js';

/** Las tablas tienen seguridad por empresa y grupo (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDePlanillasDrizzle implements RepositorioDePlanillas {
  async buscar(id: PlanillaId): Promise<Planilla | null> {
    const [fila] = await transaccionEnCurso().select().from(planillas).where(eq(planillas.id, id.valor));
    return fila ? mapeadorDePlanilla.aEntidad(fila) : null;
  }

  async bloquear(id: PlanillaId): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.execute(sql`select pg_advisory_xact_lock(hashtextextended(${id.valor}, 0))`);
    await transaccion.select({ id: planillas.id }).from(planillas).where(eq(planillas.id, id.valor)).for('update');
  }

  async agregar(planilla: Planilla): Promise<void> {
    await transaccionEnCurso().insert(planillas).values(mapeadorDePlanilla.aFila(planilla));
  }

  async guardar(planilla: Planilla): Promise<void> {
    const { id, empresaId, numero, anio, ...cambios } = mapeadorDePlanilla.aFila(planilla);
    await transaccionEnCurso().update(planillas).set(cambios).where(eq(planillas.id, planilla.id.valor));
  }

  async eliminar(planilla: Planilla): Promise<void> {
    await transaccionEnCurso().delete(planillas).where(eq(planillas.id, planilla.id.valor));
  }

  async liberarNovedades(planillaId: string): Promise<void> {
    await transaccionEnCurso().update(novedades).set({ planillaId: null }).where(eq(novedades.planillaId, planillaId));
  }
}
