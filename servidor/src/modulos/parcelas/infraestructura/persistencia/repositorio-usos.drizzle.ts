import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioUsos } from '../../aplicacion/puertos/usos.js';
import type { Uso, UsoId } from '../../dominio/uso.js';
import { mapeadorDeUso } from './uso.mapeador.js';
import { usos } from './usos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS); el caso de uso carga antes la parcela, que sí lleva el alcance por localidad. */
export class RepositorioUsosDrizzle implements RepositorioUsos {
  async buscar(id: UsoId): Promise<Uso | null> {
    const [fila] = await transaccionEnCurso().select().from(usos).where(eq(usos.id, id.valor));
    return fila ? mapeadorDeUso.aEntidad(fila) : null;
  }

  async agregar(uso: Uso): Promise<void> {
    await transaccionEnCurso().insert(usos).values(mapeadorDeUso.aFila(uso));
  }

  async guardar(uso: Uso): Promise<void> {
    await transaccionEnCurso().update(usos).set(mapeadorDeUso.aFila(uso)).where(eq(usos.id, uso.id.valor));
  }

  async eliminar(uso: Uso): Promise<void> {
    await transaccionEnCurso().delete(usos).where(eq(usos.id, uso.id.valor));
  }
}
