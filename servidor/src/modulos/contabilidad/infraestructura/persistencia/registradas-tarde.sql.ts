import { and, eq, gt, inArray, lt, notExists, or, isNull, sql, type SQLWrapper } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { DatosDeDocumentoRegistrado } from '../../../core/contratos/libro-de-compras.contratos.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AnuladaSinPartida, TardiaAnulada } from '../../aplicacion/puertos/puertos-de-apertura.js';
import type { HechoPorAnotar } from '../../aplicacion/puertos/puertos-de-hechos.js';
import {
  ALTAS_QUE_SE_ANULAN,
  SE_VUELVEN_A_ASENTAR,
  type AltaQueSeAnula,
} from '../../dominio/hechos/altas-que-se-anulan.js';
import { ALTA_DE_LA_COMPRA } from '../../dominio/hechos/reglas/libro-de-compras-registrado.js';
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
        // Lo registrado tarde y anulado entra en la apertura nueva: su reversa se vuelve a hacer como contraria.
        or(anterior, inArray(hechos.nombre, [DEVUELTO_A_CONSTRUCCION, ...SE_VUELVEN_A_ASENTAR])),
      ),
    ),
  );
}

/** El alta contabilizada de algo anterior al inicio sin ninguna partida vigente. */
function altaSinPartida(nombre: string, fechaDeInicio: string) {
  const suPartida = transaccionEnCurso()
    .select({ uno: partidas.id })
    .from(partidas)
    .where(and(eq(partidas.hechoEventoId, hechos.eventoId), eq(partidas.estado, 'contabilizada')));
  return and(
    eq(hechos.nombre, nombre),
    eq(hechos.estado, 'contabilizado'),
    lt(hechos.fechaDelHecho, fechaDeInicio),
    notExists(suPartida),
  );
}

/** Las altas y sus anulaciones: el mismo documento en el registro de eventos del core. */
const alta = alias(registroDeEventos, 'alta');
const anulacion = alias(registroDeEventos, 'anulacion');
const intermedia = alias(registroDeEventos, 'intermedia');
const suAnulacion = alias(hechos, 'su_anulacion');

const delDocumento = (datos: SQLWrapper, llave: string) => sql`${datos} ->> ${llave} = ${alta.datos} ->> ${llave}`;

const cumple = (datos: SQLWrapper, condicion: AltaQueSeAnula['soloSi']) =>
  condicion && sql`${datos} ->> ${condicion.dato} = ${condicion.valor}`;

/**
 * La primera salida del documento después de su alta, y solo si fue una anulación: quien se devolvió y se asignó otra vez
 * tiene otra alta.
 */
function suPrimeraSalida({ anulacion: nombre, llave, soloSi, cuales }: AltaQueSeAnula) {
  const antes = transaccionEnCurso()
    .select({ uno: intermedia.id })
    .from(intermedia)
    .where(
      and(
        eq(intermedia.nombre, nombre),
        delDocumento(intermedia.datos, llave),
        cumple(intermedia.datos, cuales),
        gt(intermedia.numero, alta.numero),
        lt(intermedia.numero, anulacion.numero),
      ),
    );
  return and(
    eq(anulacion.nombre, nombre),
    delDocumento(anulacion.datos, llave),
    gt(anulacion.numero, alta.numero),
    cumple(anulacion.datos, cuales),
    cumple(anulacion.datos, soloSi),
    notExists(antes),
  );
}

async function anuladasDe(par: AltaQueSeAnula, fechaDeInicio: string): Promise<AnuladaSinPartida[]> {
  // En una compra informa el saldo su destino; en lo demás, el módulo del alta.
  const informa = sql<string>`coalesce(${alta.datos} ->> 'destino', split_part(${alta.nombre}, '.', 1))`;
  const filas = await transaccionEnCurso()
    .select({ hecho: hechos, anulacionEventoId: anulacion.id, moduloQueInforma: informa })
    .from(hechos)
    .innerJoin(alta, eq(alta.id, hechos.eventoId))
    .innerJoin(anulacion, suPrimeraSalida(par))
    .innerJoin(suAnulacion, and(eq(suAnulacion.eventoId, anulacion.id), eq(suAnulacion.estado, 'contabilizado')))
    .where(altaSinPartida(par.alta, fechaDeInicio));
  return filas.map(({ hecho, ...resto }) => ({ alta: comoAnteriorAlInicio(hecho), ...resto }));
}

/**
 * Las altas anteriores al inicio, contabilizadas, que ya no tienen partida vigente porque al anularlas se anuló (error de
 * captura con su mes abierto, o un comprobante o gasto anulado). La apertura nueva las trae hasta el día en que se
 * anularon.
 */
export async function altasAnuladasSinPartida(fechaDeInicio: string): Promise<AnuladaSinPartida[]> {
  const anuladas: AnuladaSinPartida[] = [];
  for (const par of ALTAS_QUE_SE_ANULAN) anuladas.push(...(await anuladasDe(par, fechaDeInicio)));
  return anuladas;
}

/** La anulación del mismo documento, esté como esté en la bandeja, con el mismo criterio que usa la apertura nueva. */
function anulacionDelAlta() {
  const deCadaPar = ALTAS_QUE_SE_ANULAN.map((par) =>
    and(
      eq(alta.nombre, par.alta),
      eq(anulacion.nombre, par.anulacion),
      delDocumento(anulacion.datos, par.llave),
      cumple(anulacion.datos, par.cuales),
      cumple(anulacion.datos, par.soloSi),
    ),
  );
  return transaccionEnCurso()
    .select({ uno: anulacion.id })
    .from(anulacion)
    .innerJoin(alta, eq(alta.id, hechos.eventoId))
    .where(and(gt(anulacion.numero, alta.numero), or(...deCadaPar)));
}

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
