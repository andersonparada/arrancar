import { and, desc, eq } from 'drizzle-orm';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PartidasAutomaticasDelPeriodo } from '../../aplicacion/puertos/puertos-de-cierre.js';
import type { Partida, PartidaId } from '../../dominio/partida.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { partidas } from './partidas.tablas.js';
import { RepositorioPartidasDrizzle } from './repositorio-partidas.drizzle.js';

/** La tabla tiene seguridad por empresa (RLS): solo se ven las partidas de la empresa activa. */
export class PartidasAutomaticasDelPeriodoDrizzle implements PartidasAutomaticasDelPeriodo {
  constructor(private readonly repositorio = new RepositorioPartidasDrizzle()) {}

  async vigentes({ ejercicio, mes }: ClaveDePeriodo): Promise<Partida[]> {
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(
        and(
          eq(partidas.ejercicio, ejercicio),
          eq(partidas.mes, mes),
          eq(partidas.tipo, 'automatica'),
          eq(partidas.estado, 'contabilizada'),
        ),
      )
      .orderBy(desc(partidas.numero));
    const encontradas: Partida[] = [];
    for (const { id } of filas) {
      const partida = await this.repositorio.buscarParaCambiar(Identificador.desde(id) as PartidaId);
      if (partida) encontradas.push(partida);
    }
    return encontradas;
  }
}
