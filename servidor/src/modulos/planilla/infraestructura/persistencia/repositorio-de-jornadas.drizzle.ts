import { and, eq, gte } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeJornadas } from '../../aplicacion/puertos/puertos-de-cuadrillas.js';
import type { JornadaDeCuadrilla, JornadaId } from '../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { mapeadorDeJornada } from './jornada-de-cuadrilla.mapeador.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';

export class RepositorioDeJornadasDrizzle implements RepositorioDeJornadas {
  async buscar(id: JornadaId): Promise<JornadaDeCuadrilla | null> {
    const [fila] = await this.porId(id);
    return fila ? mapeadorDeJornada.aEntidad(fila) : null;
  }

  async buscarParaCambiar(id: JornadaId): Promise<JornadaDeCuadrilla | null> {
    const [fila] = await this.porId(id).for('update');
    return fila ? mapeadorDeJornada.aEntidad(fila) : null;
  }

  private porId(id: JornadaId) {
    return transaccionEnCurso().select().from(jornadasDeCuadrilla).where(eq(jornadasDeCuadrilla.id, id.valor));
  }

  async agregar(jornada: JornadaDeCuadrilla): Promise<void> {
    await transaccionEnCurso().insert(jornadasDeCuadrilla).values(mapeadorDeJornada.aFila(jornada));
  }

  async guardar(jornada: JornadaDeCuadrilla): Promise<void> {
    await transaccionEnCurso()
      .update(jornadasDeCuadrilla)
      .set(mapeadorDeJornada.aCambios(jornada))
      .where(eq(jornadasDeCuadrilla.id, jornada.id.valor));
  }

  async vigentesDesde(cuadrillaId: string, fecha: string): Promise<JornadaDeCuadrilla[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(jornadasDeCuadrilla)
      .where(
        and(
          eq(jornadasDeCuadrilla.cuadrillaId, cuadrillaId),
          eq(jornadasDeCuadrilla.estado, 'vigente'),
          gte(jornadasDeCuadrilla.fecha, fecha),
        ),
      )
      .for('update');
    return filas.map((fila) => mapeadorDeJornada.aEntidad(fila));
  }
}
