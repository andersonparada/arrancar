import { and, eq, ne } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioPartidas } from '../../aplicacion/puertos/puertos-de-partidas.js';
import type { Partida, PartidaId } from '../../dominio/partida.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { mapeadorDePartida } from './partida.mapeador.js';
import { partidas } from './partidas.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioPartidasDrizzle implements RepositorioPartidas {
  buscar(id: PartidaId): Promise<Partida | null> {
    return this.leer(id, false);
  }

  buscarParaCambiar(id: PartidaId): Promise<Partida | null> {
    return this.leer(id, true);
  }

  async agregar(partida: Partida): Promise<void> {
    await transaccionEnCurso().insert(partidas).values(mapeadorDePartida.aFila(partida));
    await this.insertarLineas(partida);
  }

  async guardar(partida: Partida): Promise<void> {
    const { id, empresaId: _empresa, ...datos } = mapeadorDePartida.aFila(partida);
    await transaccionEnCurso().update(partidas).set(datos).where(eq(partidas.id, id!));
  }

  async reemplazarLineas(partida: Partida): Promise<void> {
    await transaccionEnCurso().delete(lineasDePartida).where(eq(lineasDePartida.partidaId, partida.id.valor));
    await this.insertarLineas(partida);
  }

  async eliminar(partida: Partida): Promise<void> {
    await transaccionEnCurso().delete(partidas).where(eq(partidas.id, partida.id.valor));
  }

  async tieneReversa(id: PartidaId): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(and(eq(partidas.reversaDeId, id.valor), ne(partidas.estado, 'anulada')))
      .limit(1);
    return fila !== undefined;
  }

  private async insertarLineas(partida: Partida): Promise<void> {
    const filas = mapeadorDePartida.aFilasDeLineas(partida);
    if (filas.length > 0) await transaccionEnCurso().insert(lineasDePartida).values(filas);
  }

  private async leer(id: PartidaId, bloqueando: boolean): Promise<Partida | null> {
    const consulta = transaccionEnCurso().select().from(partidas).where(eq(partidas.id, id.valor));
    const [fila] = bloqueando ? await consulta.for('update') : await consulta;
    if (!fila) return null;
    const lineas = await transaccionEnCurso()
      .select()
      .from(lineasDePartida)
      .where(eq(lineasDePartida.partidaId, id.valor));
    return mapeadorDePartida.aEntidad(fila, lineas);
  }
}
