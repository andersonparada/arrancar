import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioVariedades } from '../../aplicacion/puertos/repositorio-variedades.js';
import type { Variedad, VariedadId } from '../../dominio/variedad.js';
import { mapeadorDeVariedad } from './variedad.mapeador.js';
import { ciclos } from './ciclos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';
import { variedades } from './variedades.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioVariedadesDrizzle implements RepositorioVariedades {
  async buscar(id: VariedadId): Promise<Variedad | null> {
    const [fila] = await transaccionEnCurso().select().from(variedades).where(eq(variedades.id, id.valor));
    return fila ? mapeadorDeVariedad.aEntidad(fila) : null;
  }

  async agregar(variedad: Variedad): Promise<void> {
    await transaccionEnCurso().insert(variedades).values(mapeadorDeVariedad.aFila(variedad));
  }

  async guardar(variedad: Variedad): Promise<void> {
    await transaccionEnCurso()
      .update(variedades)
      .set(mapeadorDeVariedad.aFila(variedad))
      .where(eq(variedades.id, variedad.id.valor));
  }

  async eliminar(id: VariedadId): Promise<void> {
    await transaccionEnCurso().delete(variedades).where(eq(variedades.id, id.valor));
  }

  /** Nada la usa todavía: CU-2 comprobará aquí las plantaciones y los ciclos. */
  /** Si hay plantaciones o ciclos de la variedad. */
  async enUso(id: VariedadId): Promise<boolean> {
    const [deCiclo] = await transaccionEnCurso()
      .select({ id: ciclos.id })
      .from(ciclos)
      .where(eq(ciclos.variedadId, id.valor))
      .limit(1);
    const [dePlantacion] = await transaccionEnCurso()
      .select({ id: plantaciones.id })
      .from(plantaciones)
      .where(eq(plantaciones.variedadId, id.valor))
      .limit(1);
    return deCiclo !== undefined || dePlantacion !== undefined;
  }
}
