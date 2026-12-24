import { and, asc, eq, gt, isNull, lte, ne, notExists, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CorregidoDespues } from '../../dominio/cierre/lo-corregido-despues.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const originales = alias(partidas, 'originales');
const reversas = alias(partidas, 'reversas');

/** Una diferencia reversada por la corrección siguiente no mueve nada: no cuenta, como tampoco su reversa. */
const sinReversar = () =>
  notExists(
    transaccionEnCurso()
      .select({ uno: reversas.id })
      .from(reversas)
      .where(and(eq(reversas.reversaDeId, partidas.id), ne(reversas.estado, 'anulada'))),
  );

/** La contraria posterior al corte, o la reversa posterior de algo que al corte estaba en el mayor. */
const posteriorAlCorte = (corte: string) =>
  and(
    eq(partidas.deLoRecogido, true),
    eq(partidas.estado, 'contabilizada'),
    gt(partidas.fecha, corte),
    or(and(isNull(partidas.reversaDeId), sinReversar()), lte(originales.fecha, corte)),
  );

const filasDespuesDe = (corte: string) =>
  transaccionEnCurso()
    .select({
      eventoId: registroDeEventos.id,
      nombre: registroDeEventos.nombre,
      datos: registroDeEventos.datos,
      fecha: partidas.fecha,
      glosa: partidas.glosa,
      reversaDeId: partidas.reversaDeId,
      cuentaId: lineasDePartida.cuentaId,
      debe: lineasDePartida.debe,
      haber: lineasDePartida.haber,
    })
    .from(partidas)
    .innerJoin(registroDeEventos, eq(registroDeEventos.id, partidas.hechoEventoId))
    .innerJoin(lineasDePartida, eq(lineasDePartida.partidaId, partidas.id))
    .leftJoin(originales, eq(originales.id, partidas.reversaDeId))
    .where(posteriorAlCorte(corte))
    .orderBy(asc(partidas.numero));

/** Lo que las correcciones de lo recogido por la apertura mueven después del corte, juntado por evento. */
export async function corregidoDespuesDe(corte: string): Promise<CorregidoDespues[]> {
  const porEvento = new Map<string, CorregidoDespues & { porCuenta: Map<string, number> }>();
  for (const fila of await filasDespuesDe(corte)) {
    const actual = porEvento.get(fila.eventoId) ?? {
      evento: { nombre: fila.nombre, datos: fila.datos as object },
      fecha: fila.fecha,
      glosa: fila.glosa,
      porCuenta: new Map<string, number>(),
    };
    // La glosa que se muestra es la de la contraria, no la de una reversa.
    if (!fila.reversaDeId) actual.glosa = fila.glosa;
    const neto = aCentavos(fila.debe) - aCentavos(fila.haber);
    actual.porCuenta.set(fila.cuentaId, (actual.porCuenta.get(fila.cuentaId) ?? 0) + neto);
    porEvento.set(fila.eventoId, actual);
  }
  return [...porEvento.values()];
}
