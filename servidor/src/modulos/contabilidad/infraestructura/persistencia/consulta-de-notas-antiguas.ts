import { and, between, count, eq, exists, notExists, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { fechasDeClave } from '../../dominio/cierre/calendario-de-cierre.js';
import type { AvisoDelHecho } from '../../dominio/hechos/plan-de-hecho.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { hechos } from './hechos.tablas.js';
import { partidas } from './partidas.tablas.js';

/** Los hechos del mes con ese aviso: por la fecha de su partida o, si no la hay, por la del hecho. */
export async function contarHechosConAviso(clave: ClaveDePeriodo, aviso: AvisoDelHecho): Promise<number> {
  const tx = transaccionEnCurso();
  const { desde, hasta } = fechasDeClave(clave);
  const suyas = eq(partidas.hechoEventoId, hechos.eventoId);
  const delMes = tx
    .select({ uno: sql`1` })
    .from(partidas)
    .where(and(suyas, between(partidas.fecha, desde, hasta)));
  const cualquiera = tx
    .select({ uno: sql`1` })
    .from(partidas)
    .where(suyas);
  const sinPartida = and(notExists(cualquiera), between(hechos.fechaDelHecho, desde, hasta));
  const [{ total } = { total: 0 }] = await tx
    .select({ total: count() })
    .from(hechos)
    .where(and(eq(hechos.avisoCodigo, aviso), or(exists(delMes), sinPartida)));
  return total;
}
