import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeCuadrillas } from '../../aplicacion/puertos/puertos-de-cuadrillas.js';
import type { Cuadrilla, CuadrillaId } from '../../dominio/cuadrillas/cuadrilla.js';
import { mapeadorDeCuadrilla } from './cuadrilla.mapeador.js';
import { cuadrillas } from './cuadrillas.tablas.js';

export class RepositorioDeCuadrillasDrizzle implements RepositorioDeCuadrillas {
  async buscar(id: CuadrillaId): Promise<Cuadrilla | null> {
    const [fila] = await transaccionEnCurso().select().from(cuadrillas).where(eq(cuadrillas.id, id.valor));
    return fila ? mapeadorDeCuadrilla.aEntidad(fila) : null;
  }

  async agregar(cuadrilla: Cuadrilla): Promise<void> {
    await transaccionEnCurso().insert(cuadrillas).values(mapeadorDeCuadrilla.aFila(cuadrilla));
  }

  async guardar(cuadrilla: Cuadrilla): Promise<void> {
    await transaccionEnCurso()
      .update(cuadrillas)
      .set(mapeadorDeCuadrilla.aCambios(cuadrilla))
      .where(eq(cuadrillas.id, cuadrilla.id.valor));
  }

  async eliminar(id: CuadrillaId): Promise<void> {
    await transaccionEnCurso().delete(cuadrillas).where(eq(cuadrillas.id, id.valor));
  }
}
