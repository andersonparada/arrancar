import { and, count, desc, eq, exists, gte, ilike, lte, ne, or, sql, type SQL, asc } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDePartidas, PaginaDePartidasDto, PartidaDto } from '../../aplicacion/dto/partida.dto.js';
import type { ConsultasPartidas } from '../../aplicacion/puertos/puertos-de-partidas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { DEBE_ANTES_QUE_HABER } from './orden-de-las-lineas.js';
import { reservaLevantada, terceroVisible } from './lectura-reservada.js';
import { aDtoDePartida, aResumenDePartida } from './partida-dto.mapeador.js';
import { partidas } from './partidas.tablas.js';

const escapar = (texto: string) => texto.replace(/[\\%_]/g, '\\$&');

/** Las líneas que cumplen algo (una cuenta, un tercero) de la partida de afuera. */
const conLinea = (condicion: SQL) =>
  exists(
    transaccionEnCurso()
      .select({ uno: sql`1` })
      .from(lineasDePartida)
      .where(and(eq(lineasDePartida.partidaId, partidas.id), condicion)),
  );

/** Lo que se filtra en la propia partida: fechas, tipo, estado y origen. */
function condicionesDeLaPartida(filtro: FiltroDePartidas): (SQL | undefined)[] {
  return [
    filtro.desde ? gte(partidas.fecha, filtro.desde) : undefined,
    filtro.hasta ? lte(partidas.fecha, filtro.hasta) : undefined,
    filtro.tipo ? eq(partidas.tipo, filtro.tipo) : undefined,
    filtro.estado ? eq(partidas.estado, filtro.estado) : undefined,
    filtro.origenModulo ? eq(partidas.origenModulo, filtro.origenModulo) : undefined,
    filtro.origenDocumentoId ? eq(partidas.origenDocumentoId, filtro.origenDocumentoId) : undefined,
  ];
}

/** Lo que se filtra en las líneas: la cuenta o el tercero. */
function condicionesDeLasLineas(filtro: FiltroDePartidas): (SQL | undefined)[] {
  return [
    filtro.cuentaId ? conLinea(eq(lineasDePartida.cuentaId, filtro.cuentaId)) : undefined,
    filtro.terceroId ? conLinea(eq(terceroVisible, filtro.terceroId)) : undefined,
  ];
}

/** El texto busca en la glosa, y si son solo dígitos también el número de la partida. */
function condicionDelTexto(texto: string | undefined): SQL | undefined {
  const limpio = texto?.trim();
  if (!limpio) return undefined;
  const numero = /^\d{1,9}$/.test(limpio) ? Number(limpio) : null;
  return or(ilike(partidas.glosa, `%${escapar(limpio)}%`), numero === null ? undefined : eq(partidas.numero, numero));
}

const condicionesDe = (filtro: FiltroDePartidas): (SQL | undefined)[] => [
  ...condicionesDeLaPartida(filtro),
  ...condicionesDeLasLineas(filtro),
  condicionDelTexto(filtro.texto),
];

/**
 * Las líneas con su cuenta y el nombre del tercero, que sale vacío si es una lectura reservada (P-14). Un borrador sale
 * como se escribió, para no cambiarle el orden al guardarlo otra vez; lo demás, con el Debe primero.
 */
const lineasDe = ({ id, estado }: { id: string; estado: string }) =>
  transaccionEnCurso()
    .select({
      linea: lineasDePartida,
      cuentaCodigo: cuentas.codigo,
      cuentaNombre: cuentas.nombre,
      terceroNombre: terceros.nombreMostrar,
      reservaLevantada,
    })
    .from(lineasDePartida)
    .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
    .leftJoin(terceros, eq(terceros.id, terceroVisible))
    .where(eq(lineasDePartida.partidaId, id))
    .orderBy(...(estado === 'borrador' ? [asc(lineasDePartida.numero)] : DEBE_ANTES_QUE_HABER));

/** Lecturas de las partidas para pantallas: la lista con filtros y la ficha con sus líneas. */
export class ConsultasPartidasDrizzle implements ConsultasPartidas {
  async listar(filtro: FiltroDePartidas): Promise<PaginaDePartidasDto> {
    const donde = and(...condicionesDe(filtro));
    const filas = await transaccionEnCurso()
      .select()
      .from(partidas)
      .where(donde)
      .orderBy(desc(partidas.fecha), sql`${partidas.numero} desc nulls first`, desc(partidas.creadoEn))
      .limit(filtro.limite)
      .offset((filtro.pagina - 1) * filtro.limite);
    const [conteo] = await transaccionEnCurso().select({ total: count() }).from(partidas).where(donde);
    return { elementos: filas.map(aResumenDePartida), total: conteo?.total ?? 0 };
  }

  async obtener(partidaId: string): Promise<PartidaDto> {
    const tx = transaccionEnCurso();
    const [fila] = await tx.select().from(partidas).where(eq(partidas.id, partidaId));
    if (!fila) throw new RecursoNoEncontrado('La partida');
    const lineas = await lineasDe(fila);
    const [reversa] = await tx
      .select({ id: partidas.id })
      .from(partidas)
      .where(and(eq(partidas.reversaDeId, partidaId), ne(partidas.estado, 'anulada')));
    return aDtoDePartida({ fila, lineas, reversadaPorId: reversa?.id ?? null });
  }
}
