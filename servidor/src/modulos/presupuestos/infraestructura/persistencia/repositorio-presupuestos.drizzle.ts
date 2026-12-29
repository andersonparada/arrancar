import { and, eq, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioPresupuestos } from '../../aplicacion/puertos/repositorio-presupuestos.js';
import type { Presupuesto, PresupuestoId } from '../../dominio/presupuesto.js';
import { mapeadorDePresupuesto } from './presupuesto.mapeador.js';
import { presupuestos } from './presupuestos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioPresupuestosDrizzle implements RepositorioPresupuestos {
  async bloquear(id: PresupuestoId): Promise<Presupuesto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(presupuestos)
      .where(eq(presupuestos.id, id.valor))
      .for('update');
    return fila ? mapeadorDePresupuesto.aEntidad(fila) : null;
  }

  async buscarPresupuesto(id: PresupuestoId): Promise<Presupuesto | null> {
    const [fila] = await transaccionEnCurso().select().from(presupuestos).where(eq(presupuestos.id, id.valor));
    return fila ? mapeadorDePresupuesto.aEntidad(fila) : null;
  }

  async agregar(presupuesto: Presupuesto): Promise<void> {
    await transaccionEnCurso().insert(presupuestos).values(mapeadorDePresupuesto.aFila(presupuesto));
  }

  async guardar(presupuesto: Presupuesto): Promise<void> {
    const { id, empresaId, ...datos } = mapeadorDePresupuesto.aFila(presupuesto);
    await transaccionEnCurso().update(presupuestos).set(datos).where(eq(presupuestos.id, presupuesto.id.valor));
  }

  async eliminar(presupuesto: Presupuesto): Promise<void> {
    await transaccionEnCurso().delete(presupuestos).where(eq(presupuestos.id, presupuesto.id.valor));
  }

  async otroPrincipalEnSusMeses(presupuesto: Presupuesto): Promise<string | null> {
    const { mesInicial, meses } = presupuesto.instantanea();
    const seCruzan = sql`daterange(${presupuestos.mesInicial}, (${presupuestos.mesInicial} + make_interval(months => ${presupuestos.meses}))::date)
      && daterange(${mesInicial}::date, (${mesInicial}::date + make_interval(months => ${meses}::int))::date)`;
    const [fila] = await transaccionEnCurso()
      .select({ nombre: presupuestos.nombre })
      .from(presupuestos)
      .where(and(eq(presupuestos.esPrincipal, true), ne(presupuestos.id, presupuesto.id.valor), seCruzan))
      .limit(1);
    return fila?.nombre ?? null;
  }

  async hayAprobados(): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: presupuestos.id })
      .from(presupuestos)
      .where(ne(presupuestos.estado, 'borrador'))
      .limit(1);
    return fila !== undefined;
  }
}
