import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, like, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Conciliatoria, CorteDeConciliatorias } from '../../dominio/cierre/conciliatorias.js';
import { descripcionDeConciliatoria } from '../../dominio/cierre/descripcion-de-conciliatoria.js';
import { ALTA_DE_LA_COMPRA } from '../../dominio/hechos/reglas/libro-de-compras-registrado.js';
import { hechos } from './hechos.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const ANULACION_DE_LA_COMPRA = 'libro-de-compras.documento_anulado';

/**
 * Los eventos cuyas bajas se explican: los de las compras y los de lo que Cuentas por pagar fecha igual que la partida.
 * Kárdex, Cultivos, Activos fijos y Planilla tienen reglas de fecha propias y quedan fuera hasta revisarlos.
 */
const CON_BAJAS = [
  'libro-de-compras.%',
  'cuentas-por-pagar.pago_%',
  'cuentas-por-pagar.ajuste_%',
  'cuentas-por-pagar.reintegro_%',
];
/** De estos se explica además el alta asentada después. */
const CON_ALTAS = [...CON_BAJAS, 'bancos.%', 'caja-chica.%', 'cuentas-por-liquidar.%'];

const deEventos = (patrones: readonly string[]) => or(...patrones.map((p) => like(registroDeEventos.nombre, p)));

const columnas = {
  partidaId: partidas.id,
  numero: partidas.numero,
  glosa: partidas.glosa,
  fecha: partidas.fecha,
  fechaDeLaPartida: partidas.fechaDelHecho,
  reversaDeId: partidas.reversaDeId,
  documentoId: partidas.origenDocumentoId,
  nombre: registroDeEventos.nombre,
  cuentaId: lineasDePartida.cuentaId,
  debe: lineasDePartida.debe,
  haber: lineasDePartida.haber,
};

/** Lo automático de unas cuentas, con su evento, su hecho y sus líneas en ellas. */
const automaticas = () =>
  transaccionEnCurso()
    .select({ ...columnas, fechaDelEvento: hechos.fechaDelHecho })
    .from(partidas)
    .innerJoin(registroDeEventos, eq(registroDeEventos.id, partidas.hechoEventoId))
    .innerJoin(hechos, and(eq(hechos.eventoId, partidas.hechoEventoId), eq(hechos.empresaId, partidas.empresaId)))
    .innerJoin(lineasDePartida, eq(lineasDePartida.partidaId, partidas.id));

/** Lo que ya explican las correcciones de lo recogido por la apertura no se repite aquí. */
const deLasCuentas = (cuentaIds: readonly string[]) =>
  and(
    eq(partidas.tipo, 'automatica'),
    eq(partidas.deLoRecogido, false),
    inArray(lineasDePartida.cuentaId, [...cuentaIds]),
  );

/**
 * A y B: contabilizada después del corte y de un hecho de hasta el corte. En una reversa cuenta el día real de la baja
 * (el del hecho), porque la partida lo sube a la fecha de la original.
 */
const asentadasDespues = ({ corte, cuentaIds }: CorteDeConciliatorias) =>
  automaticas()
    .where(
      and(
        deLasCuentas(cuentaIds),
        eq(partidas.estado, 'contabilizada'),
        gt(partidas.fecha, corte),
        or(
          and(isNull(partidas.reversaDeId), lte(partidas.fechaDelHecho, corte), deEventos(CON_ALTAS)),
          and(isNotNull(partidas.reversaDeId), lte(hechos.fechaDelHecho, corte), deEventos(CON_BAJAS)),
        ),
      ),
    )
    .orderBy(asc(partidas.numero));

const vivas = alias(partidas, 'vivas');

/** Un rearme puede dejar anulada una partida vieja y tener la compra en otra: entonces el Mayor sí la tiene. */
const sinOtraContabilizada = () =>
  notExists(
    transaccionEnCurso()
      .select({ uno: vivas.id })
      .from(vivas)
      .where(
        and(
          eq(vivas.origenModulo, partidas.origenModulo),
          eq(vivas.origenDocumentoId, partidas.origenDocumentoId),
          eq(vivas.estado, 'contabilizada'),
          isNull(vivas.reversaDeId),
          ne(vivas.id, partidas.id),
        ),
      ),
  );

const anulacion = alias(registroDeEventos, 'anulacion');
const fechaDeAnulacion = sql<string>`${anulacion.datos}->>'fecha'`;

/** C: la compra anulada después del corte, con su partida cancelada. Cuentas por pagar la cuenta hasta ese día. */
const anuladasDespues = ({ corte, cuentasDeProveedores }: CorteDeConciliatorias) =>
  transaccionEnCurso()
    .select({ ...columnas, fechaDeAnulacion })
    .from(partidas)
    .innerJoin(registroDeEventos, eq(registroDeEventos.id, partidas.hechoEventoId))
    .innerJoin(lineasDePartida, eq(lineasDePartida.partidaId, partidas.id))
    .innerJoin(
      anulacion,
      and(
        eq(anulacion.empresaId, partidas.empresaId),
        eq(anulacion.nombre, ANULACION_DE_LA_COMPRA),
        sql`${anulacion.datos}->>'documentoId' = ${partidas.origenDocumentoId}::text`,
      ),
    )
    .where(
      and(
        deLasCuentas(cuentasDeProveedores),
        eq(partidas.estado, 'anulada'),
        eq(registroDeEventos.nombre, ALTA_DE_LA_COMPRA),
        lte(partidas.fechaDelHecho, corte),
        sql`${fechaDeAnulacion} > ${corte}`,
        sinOtraContabilizada(),
      ),
    )
    .orderBy(desc(partidas.numero));

type Fila = Awaited<ReturnType<typeof asentadasDespues>>[number] & { fechaDeAnulacion?: string };

function cabecera(fila: Fila): Conciliatoria {
  const anulada = fila.fechaDeAnulacion !== undefined;
  const reversa = !anulada && fila.reversaDeId !== null;
  return {
    partidaId: fila.partidaId,
    numero: fila.numero,
    descripcion: descripcionDeConciliatoria(fila.nombre, fila.glosa),
    tipo: anulada ? 'anulada_despues' : reversa ? 'baja_asentada_despues' : 'asentada_despues',
    fechaDelHecho: (reversa ? fila.fechaDelEvento : fila.fechaDeLaPartida)!,
    fecha: fila.fecha,
    fechaDeAnulacion: fila.fechaDeAnulacion ?? null,
    porCuenta: new Map(),
  };
}

/** Junta las líneas de cada partida. */
function porPartida(filas: readonly Fila[]): Conciliatoria[] {
  const juntas = new Map<string, Conciliatoria & { porCuenta: Map<string, number> }>();
  for (const fila of filas) {
    const actual = juntas.get(fila.partidaId) ?? { ...cabecera(fila), porCuenta: new Map<string, number>() };
    const neto = aCentavos(fila.debe) - aCentavos(fila.haber);
    actual.porCuenta.set(fila.cuentaId, (actual.porCuenta.get(fila.cuentaId) ?? 0) + neto);
    juntas.set(fila.partidaId, actual);
  }
  return [...juntas.values()];
}

/** De la compra anulada se toma una sola partida, la última: un rearme puede dejar varias anuladas. */
function unaPorDocumento(filas: readonly Fila[]): Fila[] {
  const elegida = new Map<string, string>();
  for (const { documentoId, partidaId } of filas) if (!elegida.has(documentoId!)) elegida.set(documentoId!, partidaId);
  return filas.filter(({ documentoId, partidaId }) => elegida.get(documentoId!) === partidaId);
}

/** Las partidas automáticas que explican, a la fecha de corte, lo que el auxiliar y el Mayor cuentan en fechas distintas. */
export async function conciliatoriasAlCorte(corte: CorteDeConciliatorias): Promise<Conciliatoria[]> {
  if (corte.cuentaIds.length === 0) return [];
  const despues = porPartida(await asentadasDespues(corte));
  if (corte.cuentasDeProveedores.length === 0) return despues;
  const anuladas = porPartida(unaPorDocumento((await anuladasDespues(corte)) as Fila[]));
  return [...despues, ...anuladas];
}
