import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioRubros } from '../../aplicacion/puertos/repositorio-rubros.js';
import type { Rubro, RubroId } from '../../dominio/rubro.js';
import { mapeadorDeRubro } from './rubro.mapeador.js';
import { rubros } from './rubros.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioRubrosDrizzle implements RepositorioRubros {
  async buscar(id: RubroId): Promise<Rubro | null> {
    const [fila] = await transaccionEnCurso().select().from(rubros).where(eq(rubros.id, id.valor));
    return fila ? mapeadorDeRubro.aEntidad(fila) : null;
  }

  async agregar(rubro: Rubro): Promise<void> {
    await transaccionEnCurso().insert(rubros).values(mapeadorDeRubro.aFila(rubro));
  }

  async guardar(rubro: Rubro): Promise<void> {
    await transaccionEnCurso().update(rubros).set(mapeadorDeRubro.aFila(rubro)).where(eq(rubros.id, rubro.id.valor));
  }

  async eliminar(id: RubroId): Promise<void> {
    await transaccionEnCurso().delete(rubros).where(eq(rubros.id, id.valor));
  }

  /** Si hay tipos de labor, presupuesto, labores o costos que lo usan (`cultivos.rubro_en_uso`). */
  async enUso(id: RubroId): Promise<boolean> {
    const resultado = await transaccionEnCurso().execute<{ en_uso: boolean }>(
      sql`select cultivos.rubro_en_uso(${id.valor}::uuid) as en_uso`,
    );
    return resultado.rows[0]?.en_uso === true;
  }
}
