import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioSuministros } from '../../aplicacion/puertos/repositorio-suministros.js';
import type { Suministro, SuministroId } from '../../dominio/suministro.js';
import { mapeadorDeSuministro } from './suministro.mapeador.js';
import { suministros } from './suministros.tablas.js';

/** La tabla tiene seguridad por empresa y por la finca del lote (RLS de padre): ninguna consulta necesita filtrar por ellas. */
export class RepositorioSuministrosDrizzle implements RepositorioSuministros {
  async buscar(id: SuministroId): Promise<Suministro | null> {
    const [fila] = await transaccionEnCurso().select().from(suministros).where(eq(suministros.id, id.valor));
    return fila ? mapeadorDeSuministro.aEntidad(fila) : null;
  }

  async agregar(suministro: Suministro): Promise<void> {
    await transaccionEnCurso().insert(suministros).values(mapeadorDeSuministro.aFila(suministro));
  }

  async guardarAnulacion(suministro: Suministro): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = suministro.instantanea();
    await transaccionEnCurso()
      .update(suministros)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(suministros.id, id.valor));
  }
}
