import { and, eq, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EnlacesDelAnimal, RepositorioAnimales } from '../../aplicacion/puertos/repositorio-animales.js';
import type { Animal, AnimalId } from '../../dominio/animal.js';
import { mapeadorDeAnimal } from './animal.mapeador.js';
import { animales } from './animales.tablas.js';

/** La tabla tiene seguridad por empresa y por finca (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioAnimalesDrizzle implements RepositorioAnimales {
  async buscar(id: AnimalId): Promise<Animal | null> {
    const [fila] = await transaccionEnCurso().select().from(animales).where(eq(animales.id, id.valor));
    return fila ? mapeadorDeAnimal.aEntidad(fila) : null;
  }

  async buscarEnHatoPorArete(arete: string): Promise<Animal | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(animales)
      .where(and(eq(animales.arete, arete), eq(animales.estado, 'en_hato')));
    return fila ? mapeadorDeAnimal.aEntidad(fila) : null;
  }

  async agregar(animal: Animal, enlaces?: EnlacesDelAnimal): Promise<void> {
    await transaccionEnCurso().insert(animales).values(mapeadorDeAnimal.aFila(animal, enlaces));
  }

  async guardar(animal: Animal): Promise<void> {
    await transaccionEnCurso()
      .update(animales)
      .set(mapeadorDeAnimal.aFila(animal))
      .where(eq(animales.id, animal.id.valor));
  }

  async eliminar(animal: Animal): Promise<void> {
    await transaccionEnCurso().delete(animales).where(eq(animales.id, animal.id.valor));
  }

  async compraDe(id: AnimalId): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ compraId: animales.compraId })
      .from(animales)
      .where(eq(animales.id, id.valor));
    return fila?.compraId ?? null;
  }

  async tieneDescendientes(id: AnimalId): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ uno: sql<number>`1` })
      .from(animales)
      .where(or(eq(animales.madreId, id.valor), eq(animales.padreId, id.valor)))
      .limit(1);
    return fila !== undefined;
  }
}
