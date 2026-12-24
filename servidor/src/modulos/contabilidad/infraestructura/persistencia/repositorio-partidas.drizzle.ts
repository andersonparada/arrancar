import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioPartidas } from '../../aplicacion/puertos/puertos-de-partidas.js';
import type { Partida, PartidaId } from '../../dominio/partida.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { mapeadorDePartida } from './partida.mapeador.js';
import { partidas } from './partidas.tablas.js';

/** Cuántas filas van en cada `insert`: lejos del tope de parámetros de una consulta. */
const FILAS_POR_TANDA = 500;

const enTandas = <Fila>(filas: readonly Fila[]): Fila[][] =>
  Array.from({ length: Math.ceil(filas.length / FILAS_POR_TANDA) }, (_, i) =>
    filas.slice(i * FILAS_POR_TANDA, (i + 1) * FILAS_POR_TANDA),
  );

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioPartidasDrizzle implements RepositorioPartidas {
  buscar(id: PartidaId): Promise<Partida | null> {
    return this.leer(id, false);
  }

  buscarParaCambiar(id: PartidaId): Promise<Partida | null> {
    return this.leer(id, true);
  }

  /** Varias a la vez, bloqueadas, en dos consultas; en el orden pedido. */
  async buscarVariasParaCambiar(ids: readonly string[]): Promise<Partida[]> {
    if (ids.length === 0) return [];
    const valores = [...ids];
    const filas = await transaccionEnCurso().select().from(partidas).where(inArray(partidas.id, valores)).for('update');
    const lineas = await transaccionEnCurso()
      .select()
      .from(lineasDePartida)
      .where(inArray(lineasDePartida.partidaId, valores));
    const porId = new Map(filas.map((fila) => [fila.id, fila]));
    return valores.flatMap((id) => {
      const fila = porId.get(id);
      if (!fila) return [];
      return mapeadorDePartida.aEntidad(
        fila,
        lineas.filter((linea) => linea.partidaId === id),
      );
    });
  }

  async agregar(partida: Partida): Promise<void> {
    await transaccionEnCurso().insert(partidas).values(mapeadorDePartida.aFila(partida));
    await this.insertarLineas(partida);
  }

  async agregarVarias(nuevas: readonly Partida[]): Promise<void> {
    const filas = nuevas.map((partida) => mapeadorDePartida.aFila(partida));
    for (const tanda of enTandas(filas)) await transaccionEnCurso().insert(partidas).values(tanda);
    const lineas = nuevas.flatMap((partida) => mapeadorDePartida.aFilasDeLineas(partida));
    for (const tanda of enTandas(lineas)) await transaccionEnCurso().insert(lineasDePartida).values(tanda);
  }

  async guardarContabilizadas(contabilizadas: readonly Partida[]): Promise<void> {
    const [primera] = contabilizadas;
    if (!primera) return;
    const { numero, anioDeNumero } = primera.instantanea();
    const ids = contabilizadas.map(({ id }) => id.valor);
    // Los números son seguidos: cada uno sale de la posición de su partida en la lista.
    const lugar = sql`array_position(${sql.param(ids)}::uuid[], ${partidas.id})`;
    await transaccionEnCurso()
      .update(partidas)
      .set({ estado: 'contabilizada', anioDeNumero, numero: sql`${numero}::int - 1 + ${lugar}` })
      .where(inArray(partidas.id, ids));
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
