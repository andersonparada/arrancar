import { and, eq, inArray, lt, notExists, or, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { DatosDeDocumentoRegistrado } from '../../../core/contratos/libro-de-compras.contratos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AnuladaSinPartida, TardiaAnulada } from '../../aplicacion/puertos/puertos-de-apertura.js';
import type { HechoPorAnotar } from '../../aplicacion/puertos/puertos-de-hechos.js';
import { ALTA_DE_LA_COMPRA, ANULACION_DE_LA_COMPRA } from '../../dominio/hechos/reglas/libro-de-compras-registrado.js';
import { hechos } from './hechos.tablas.js';
import { partidas } from './partidas.tablas.js';

/** La partida y su hecho: vigente, de un hecho contabilizado cuya fecha real es anterior al inicio. */
const deUnHechoAnterior = (fechaDeInicio: string) =>
  and(
    eq(partidas.estado, 'contabilizada'),
    lt(hechos.fechaDelHecho, fechaDeInicio),
    eq(hechos.estado, 'contabilizado'),
  );

/**
 * Al quitar de uso, el activo no guarda que estuvo en uso: la apertura nueva ya lo trae en construcción y la reversa de
 * una puesta en uso tardía sobra aunque su fecha sea posterior al inicio.
 */
const DEVUELTO_A_CONSTRUCCION = 'activos-fijos.activo_devuelto_a_construccion';

/** En una compra informa el saldo su destino (`cuentas-por-pagar`, `caja-chica`…), no Libro de compras. */
export const moduloQueInforma = sql<string>`coalesce(
  (select ${registroDeEventos.datos} ->> 'destino' from ${registroDeEventos}
    where ${registroDeEventos.id} = ${hechos.eventoId} and ${registroDeEventos.nombre} = ${ALTA_DE_LA_COMPRA}),
  split_part(${partidas.origenModulo}, '.', 1))`;

export const conSuHecho = and(eq(hechos.empresaId, partidas.empresaId), eq(hechos.eventoId, partidas.hechoEventoId));

/** Las automáticas que se contabilizaron en el inicio (aunque su fecha contable pasara a otro mes), sin las reversas. */
const idsDeLasTardias = (fechaDeInicio: string) =>
  transaccionEnCurso()
    .select({ id: partidas.id })
    .from(partidas)
    .innerJoin(hechos, conSuHecho)
    .where(
      and(
        deUnHechoAnterior(fechaDeInicio),
        eq(partidas.tipo, 'automatica'),
        isNull(partidas.reversaDeId),
        eq(partidas.fechaDelHecho, fechaDeInicio),
      ),
    );

/** Las tardías anteriores al inicio y las reversas de ellas que sobran al armar otra vez. */
export function loRegistradoTarde(fechaDeInicio: string) {
  const tardias = idsDeLasTardias(fechaDeInicio);
  const anterior = lt(hechos.fechaDelHecho, fechaDeInicio);
  return and(
    eq(partidas.estado, 'contabilizada'),
    eq(hechos.estado, 'contabilizado'),
    or(
      and(inArray(partidas.id, tardias), anterior),
      and(
        inArray(partidas.reversaDeId, tardias),
        // La compra registrada tarde y anulada entra en la apertura nueva: su reversa se vuelve a hacer como contraria.
        or(anterior, inArray(hechos.nombre, [DEVUELTO_A_CONSTRUCCION, ANULACION_DE_LA_COMPRA])),
      ),
    ),
  );
}

/** Las altas y sus anulaciones: el mismo documento en el registro de eventos del core. */
const alta = alias(registroDeEventos, 'alta');
const anulacion = alias(registroDeEventos, 'anulacion');
const suAnulacion = alias(hechos, 'su_anulacion');

const delMismoDocumento = and(
  eq(anulacion.nombre, ANULACION_DE_LA_COMPRA),
  sql`${anulacion.datos} ->> 'documentoId' = ${alta.datos} ->> 'documentoId'`,
);

/** El alta contabilizada de una compra anterior al inicio sin ninguna partida vigente. */
function altaSinPartida(fechaDeInicio: string) {
  const suPartida = transaccionEnCurso()
    .select({ uno: partidas.id })
    .from(partidas)
    .where(and(eq(partidas.hechoEventoId, hechos.eventoId), eq(partidas.estado, 'contabilizada')));
  return and(
    eq(hechos.nombre, ALTA_DE_LA_COMPRA),
    eq(hechos.estado, 'contabilizado'),
    lt(hechos.fechaDelHecho, fechaDeInicio),
    notExists(suPartida),
  );
}

/**
 * Las altas de compras anteriores al inicio, contabilizadas, que ya no tienen partida vigente porque al anularlas se
 * anuló (error de captura con su mes abierto). La apertura nueva las trae hasta el día en que se anularon.
 */
export async function comprasAnuladasSinPartida(fechaDeInicio: string): Promise<AnuladaSinPartida[]> {
  const destino = sql<string | null>`${alta.datos} ->> 'destino'`;
  const filas = await transaccionEnCurso()
    .select({ hecho: hechos, anulacionEventoId: anulacion.id, destino })
    .from(hechos)
    .innerJoin(alta, eq(alta.id, hechos.eventoId))
    .innerJoin(anulacion, delMismoDocumento)
    .innerJoin(suAnulacion, and(eq(suAnulacion.eventoId, anulacion.id), eq(suAnulacion.estado, 'contabilizado')))
    .where(altaSinPartida(fechaDeInicio));
  return filas.map(({ hecho, anulacionEventoId, destino: modulo }) => ({
    alta: comoAnteriorAlInicio(hecho),
    anulacionEventoId,
    moduloQueInforma: modulo ?? 'libro-de-compras',
  }));
}

/** La anulación del mismo documento, esté como esté en la bandeja. */
const anulacionDelAlta = () =>
  transaccionEnCurso()
    .select({ uno: anulacion.id })
    .from(anulacion)
    .innerJoin(alta, and(eq(alta.id, hechos.eventoId), eq(alta.nombre, ALTA_DE_LA_COMPRA)))
    .where(delMismoDocumento);

/**
 * Los hechos que quedaron como anteriores al inicio porque al cancelar la apertura se anuló su partida registrada tarde.
 * Un hecho puede tener varias anuladas (un rearme tras otro): sale una vez.
 */
export async function tardiasAnuladas(): Promise<TardiaAnulada[]> {
  const datos = sql<DatosDeDocumentoRegistrado | null>`(select ${registroDeEventos.datos} from ${registroDeEventos}
    where ${registroDeEventos.id} = ${hechos.eventoId} and ${registroDeEventos.nombre} = ${ALTA_DE_LA_COMPRA})`;
  return transaccionEnCurso()
    .selectDistinctOn([hechos.eventoId], { eventoId: hechos.eventoId, moduloQueInforma, compra: datos })
    .from(hechos)
    .innerJoin(partidas, conSuHecho)
    .where(
      and(
        eq(hechos.estado, 'anterior_al_inicio'),
        eq(partidas.estado, 'anulada'),
        eq(partidas.tipo, 'automatica'),
        isNull(partidas.reversaDeId),
        notExists(anulacionDelAlta()),
      ),
    );
}

export function comoAnteriorAlInicio(hecho: typeof hechos.$inferSelect): HechoPorAnotar {
  const { eventoId, nombre, fechaDelHecho } = hecho;
  return { eventoId, nombre, fechaDelHecho, estado: 'anterior_al_inicio' };
}
