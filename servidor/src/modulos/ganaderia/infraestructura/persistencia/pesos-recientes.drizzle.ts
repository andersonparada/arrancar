import { inArray, lte, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PesosPorId, PesosRecientes } from '../../aplicacion/puertos/pesos-recientes.js';
import { PESAJES_RECIENTES_POR_SERIE } from '../../dominio/avance-de-peso.js';
import { pesoPromedio } from '../../dominio/ganancia-diaria.js';
import { pesajes, pesajesDeLote } from './pesajes.tablas.js';

interface FilaDePeso {
  id: string;
  fecha: string;
  peso: number;
}

/** Agrupa por id y deja cada serie del más antiguo al más reciente. */
function agrupar(filas: readonly FilaDePeso[]): PesosPorId {
  const series: PesosPorId = {};
  for (const { id, fecha, peso } of [...filas].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    (series[id] ??= []).push({ fecha, pesoKg: peso });
  }
  return series;
}

/** Numera los pesajes de cada animal o lote del más reciente al más antiguo. */
const ordenDeLaSerie = (serie: SQL, fecha: SQL) =>
  sql<number>`row_number() over (partition by ${serie} order by ${fecha} desc)`.as('orden');

export class PesosRecientesDrizzle implements PesosRecientes {
  async deLosAnimales(animalIds: readonly string[]): Promise<PesosPorId> {
    if (animalIds.length === 0) return {};
    const recientes = transaccionEnCurso()
      .select({
        id: pesajes.animalId,
        fecha: pesajes.fecha,
        peso: pesajes.pesoKg,
        orden: ordenDeLaSerie(sql`${pesajes.animalId}`, sql`${pesajes.fecha}`),
      })
      .from(pesajes)
      .where(inArray(pesajes.animalId, [...animalIds]))
      .as('recientes');
    const filas = await transaccionEnCurso()
      .select({ id: recientes.id, fecha: recientes.fecha, peso: recientes.peso })
      .from(recientes)
      .where(lte(recientes.orden, PESAJES_RECIENTES_POR_SERIE));
    return agrupar(filas.map((fila) => ({ ...fila, peso: Number(fila.peso) })));
  }

  async deLosLotes(loteIds: readonly string[]): Promise<PesosPorId> {
    if (loteIds.length === 0) return {};
    const recientes = transaccionEnCurso()
      .select({
        id: pesajesDeLote.loteId,
        fecha: pesajesDeLote.fecha,
        total: pesajesDeLote.pesoTotalKg,
        cabezas: pesajesDeLote.cabezasPesadas,
        orden: ordenDeLaSerie(sql`${pesajesDeLote.loteId}`, sql`${pesajesDeLote.fecha}`),
      })
      .from(pesajesDeLote)
      .where(inArray(pesajesDeLote.loteId, [...loteIds]))
      .as('recientes');
    const filas = await transaccionEnCurso()
      .select({ id: recientes.id, fecha: recientes.fecha, total: recientes.total, cabezas: recientes.cabezas })
      .from(recientes)
      .where(lte(recientes.orden, PESAJES_RECIENTES_POR_SERIE));
    return agrupar(filas.map((f) => ({ id: f.id, fecha: f.fecha, peso: pesoPromedio(Number(f.total), f.cabezas) })));
  }
}
