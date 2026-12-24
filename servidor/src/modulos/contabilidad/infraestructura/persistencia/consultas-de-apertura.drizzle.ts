import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeApertura,
  LineaDeAperturaDelContador,
  PartidaDelContador,
  RegistradaTarde,
} from '../../aplicacion/puertos/puertos-de-apertura.js';
import { EVENTOS_DE_CLASIFICACION } from '../../dominio/hechos/movimientos-de-la-linea.js';
import type { HechoPorAnotar } from '../../aplicacion/puertos/puertos-de-hechos.js';
import type { Partida, PartidaId } from '../../dominio/partida.js';
import { hechos } from './hechos.tablas.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { terceroVisible } from './lectura-reservada.js';
import { partidas } from './partidas.tablas.js';
import type { RepositorioPartidasDrizzle } from './repositorio-partidas.drizzle.js';

/** Las que escribe el contador: tipo apertura sin módulo de origen y todavía vigentes (no anuladas). */
const delContador = and(eq(partidas.tipo, 'apertura'), isNull(partidas.origenModulo), ne(partidas.estado, 'anulada'));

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
const moduloQueInforma = sql<string>`coalesce(
  (select ${registroDeEventos.datos} ->> 'destino' from ${registroDeEventos}
    where ${registroDeEventos.id} = ${hechos.eventoId} and ${registroDeEventos.nombre} = 'libro-de-compras.documento_registrado'),
  split_part(${partidas.origenModulo}, '.', 1))`;

const conSuHecho = and(eq(hechos.empresaId, partidas.empresaId), eq(hechos.eventoId, partidas.hechoEventoId));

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
function loRegistradoTarde(fechaDeInicio: string) {
  const tardias = idsDeLasTardias(fechaDeInicio);
  const anterior = lt(hechos.fechaDelHecho, fechaDeInicio);
  return and(
    eq(partidas.estado, 'contabilizada'),
    eq(hechos.estado, 'contabilizado'),
    or(
      and(inArray(partidas.id, tardias), anterior),
      and(
        inArray(partidas.reversaDeId, tardias),
        // La compra registrada tarde y anulada tampoco entrará en la apertura nueva: su reversa sobra.
        or(anterior, inArray(hechos.nombre, [DEVUELTO_A_CONSTRUCCION, 'libro-de-compras.documento_anulado'])),
      ),
    ),
  );
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasDeAperturaDrizzle implements ConsultasDeApertura {
  constructor(private readonly repositorio: Pick<RepositorioPartidasDrizzle, 'buscarParaCambiar'>) {}

  async partidaDelContador(cuentaDeLaPuenteId: string | null): Promise<PartidaDelContador> {
    const [partida] = await transaccionEnCurso().select({ id: partidas.id }).from(partidas).where(delContador).limit(1);
    if (!partida) return { existe: false, saldoEnLaPuenteCentavos: 0 };
    if (cuentaDeLaPuenteId === null) return { existe: true, saldoEnLaPuenteCentavos: 0 };
    const [suma] = await transaccionEnCurso()
      .select({ saldo: sql<string>`coalesce(sum(${lineasDePartida.debe} - ${lineasDePartida.haber}), 0)::text` })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(delContador, eq(lineasDePartida.cuentaId, cuentaDeLaPuenteId)));
    return { existe: true, saldoEnLaPuenteCentavos: aCentavos(suma?.saldo ?? '0') };
  }

  async lineasDelContador(): Promise<LineaDeAperturaDelContador[]> {
    const filas = await transaccionEnCurso()
      .select({
        cuentaCodigo: cuentas.codigo,
        cuentaNombre: cuentas.nombre,
        debe: lineasDePartida.debe,
        haber: lineasDePartida.haber,
        terceroNit: terceros.nit,
        descripcion: lineasDePartida.descripcion,
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
      .leftJoin(terceros, eq(terceros.id, terceroVisible))
      .where(delContador)
      .orderBy(asc(partidas.creadoEn), asc(partidas.id), asc(lineasDePartida.numero));
    return filas;
  }

  async aperturasDeModulos(): Promise<Partida[]> {
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(and(eq(partidas.tipo, 'apertura'), isNotNull(partidas.origenModulo), eq(partidas.estado, 'contabilizada')))
      .orderBy(asc(partidas.numero));
    return this.bloqueadas(filas);
  }

  private async bloqueadas(filas: readonly { id: string }[]): Promise<Partida[]> {
    const encontradas: Partida[] = [];
    for (const { id } of filas) {
      const partida = await this.repositorio.buscarParaCambiar(Identificador.desde(id) as PartidaId);
      if (partida) encontradas.push(partida);
    }
    return encontradas;
  }

  async modulosConLaAperturaCancelada(claves: readonly string[]): Promise<string[]> {
    if (claves.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ modulo: partidas.origenModulo })
      .from(partidas)
      .where(
        and(
          eq(partidas.tipo, 'apertura'),
          inArray(partidas.origenModulo, [...claves]),
          isNotNull(partidas.origenDocumentoId),
        ),
      )
      .groupBy(partidas.origenModulo)
      .having(sql`bool_and(${partidas.estado} = 'anulada')`)
      .orderBy(asc(partidas.origenModulo));
    return filas.flatMap(({ modulo }) => modulo ?? []);
  }

  async clasificacionesDeCompras(): Promise<Partida[]> {
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .innerJoin(hechos, conSuHecho)
      .where(and(eq(partidas.estado, 'contabilizada'), inArray(hechos.nombre, [...EVENTOS_DE_CLASIFICACION])))
      .orderBy(asc(partidas.numero));
    return this.bloqueadas(filas);
  }

  async deLoRecogido(): Promise<Partida[]> {
    const tx = transaccionEnCurso();
    const susHechos = tx
      .select({ id: partidas.hechoEventoId })
      .from(partidas)
      .where(and(eq(partidas.deLoRecogido, true), eq(partidas.estado, 'contabilizada')));
    const filas = await tx
      .select({ id: partidas.id })
      .from(partidas)
      .where(and(eq(partidas.estado, 'contabilizada'), inArray(partidas.hechoEventoId, susHechos)))
      .orderBy(desc(sql`${partidas.reversaDeId} is not null`), asc(partidas.numero));
    return this.bloqueadas(filas);
  }

  async registradasTarde(fechaDeInicio: string): Promise<RegistradaTarde[]> {
    const filas = await transaccionEnCurso()
      .select({ id: partidas.id, hecho: hechos, moduloQueInforma })
      .from(partidas)
      .innerJoin(hechos, conSuHecho)
      .where(loRegistradoTarde(fechaDeInicio))
      // Las reversas primero, como al regenerar un período.
      .orderBy(desc(sql`${partidas.reversaDeId} is not null`), asc(partidas.numero));
    const encontradas: RegistradaTarde[] = [];
    for (const { id, hecho, moduloQueInforma: modulo } of filas) {
      const partida = await this.repositorio.buscarParaCambiar(Identificador.desde(id) as PartidaId);
      if (partida) encontradas.push({ partida, hecho: comoAnteriorAlInicio(hecho), moduloQueInforma: modulo });
    }
    return encontradas;
  }
}

function comoAnteriorAlInicio(hecho: typeof hechos.$inferSelect): HechoPorAnotar {
  const { eventoId, nombre, fechaDelHecho } = hecho;
  return { eventoId, nombre, fechaDelHecho, estado: 'anterior_al_inicio' };
}
