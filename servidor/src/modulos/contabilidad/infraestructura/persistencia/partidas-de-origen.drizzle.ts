import { alias } from 'drizzle-orm/pg-core';
import { and, asc, eq, gte, isNull, ne, notExists, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PartidasDeOrigen } from '../../aplicacion/puertos/puertos-de-hechos.js';
import type { OrigenDePartida } from '../../dominio/hechos/plan-de-hecho.js';
import type { Partida, PartidaId } from '../../dominio/partida.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { partidas } from './partidas.tablas.js';
import { RepositorioPartidasDrizzle } from './repositorio-partidas.drizzle.js';

const esDe = ({ modulo, documentoId }: OrigenDePartida) =>
  and(eq(partidas.origenModulo, modulo), eq(partidas.origenDocumentoId, documentoId));

/** La tabla tiene seguridad por empresa (RLS): solo se ven las partidas de la empresa activa. */
export class PartidasDeOrigenDrizzle implements PartidasDeOrigen {
  constructor(private readonly repositorio = new RepositorioPartidasDrizzle()) {}

  async vigentesDeVarios(origenes: readonly OrigenDePartida[]): Promise<Partida[]> {
    if (origenes.length === 0) return [];
    return this.repositorio.buscarVariasParaCambiar(await this.idsVigentes(origenes));
  }

  async vigentesDe(origen: OrigenDePartida): Promise<Partida[]> {
    const encontradas: Partida[] = [];
    for (const id of await this.idsVigentes([origen])) {
      const partida = await this.repositorio.buscarParaCambiar(Identificador.desde(id) as PartidaId);
      if (partida) encontradas.push(partida);
    }
    return encontradas;
  }

  async tuvoPartidaAnulada(eventoId: string, desde: Date): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(
        and(
          eq(partidas.hechoEventoId, eventoId),
          eq(partidas.estado, 'anulada'),
          gte(partidas.anuladaEn, desde),
          isNull(partidas.reversaDeId),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  private async idsVigentes(origenes: readonly OrigenDePartida[]): Promise<string[]> {
    const reversa = alias(partidas, 'reversa');
    const sinReversa = transaccionEnCurso()
      .select({ uno: reversa.id })
      .from(reversa)
      .where(and(eq(reversa.reversaDeId, partidas.id), ne(reversa.estado, 'anulada')));
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(
        and(
          or(...origenes.map(esDe)),
          eq(partidas.estado, 'contabilizada'),
          isNull(partidas.reversaDeId),
          notExists(sinReversa),
        ),
      )
      .orderBy(asc(partidas.fecha), asc(partidas.numero));
    return filas.map(({ id }) => id);
  }
}
