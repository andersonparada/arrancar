import { and, asc, count, eq, gte, inArray, isNotNull, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HechoSinPartidaDto, HechosSinPartidaDto } from '../../aplicacion/dto/reporte.dto.js';
import type {
  ConsultasDeHechosSinPartida,
  FiltroDeHechosSinPartida,
} from '../../aplicacion/puertos/puertos-de-reportes.js';
import { hechos } from './hechos.tablas.js';

type Rango = Pick<FiltroDeHechosSinPartida, 'desde' | 'hasta' | 'codigo'>;

const hechosPorResolver = ({ desde, hasta, codigo }: Rango): SQL | undefined =>
  and(
    or(
      inArray(hechos.estado, ['pendiente', 'con_error']),
      // Los que no llevan partida por una razón que hay que ver (la marca de una compra ya anulada).
      and(eq(hechos.estado, 'sin_partida'), isNotNull(hechos.errorDetalle)),
    ),
    codigo ? eq(hechos.errorCodigo, codigo) : undefined,
    desde ? gte(hechos.fechaDelHecho, desde) : undefined,
    hasta ? lte(hechos.fechaDelHecho, hasta) : undefined,
  );

/** La consulta solo trae los estados de `hechosPorResolver`. */
const estadoDe = (estado: string): 'con_error' | 'pendiente' | 'sin_partida' =>
  estado === 'con_error' || estado === 'sin_partida' ? estado : 'pendiente';

const unirConHechos = and(eq(hechos.eventoId, registroDeEventos.id), eq(hechos.empresaId, registroDeEventos.empresaId));

/** El día en que ocurrió, en Guatemala: en UTC, lo registrado de noche caería en el día (y el mes) siguiente. */
const diaDelEvento = sql`(${registroDeEventos.ocurridoEn} at time zone 'America/Guatemala')::date`;

const eventosSinHecho = ({ desde, hasta }: Rango, nombres: readonly string[]): SQL | undefined =>
  and(
    inArray(registroDeEventos.nombre, [...nombres]),
    isNull(hechos.eventoId),
    desde ? sql`${diaDelEvento} >= ${desde}::date` : undefined,
    hasta ? sql`${diaDelEvento} <= ${hasta}::date` : undefined,
  );

/** Las tablas tienen seguridad por empresa (RLS): solo se ven los hechos y eventos de la empresa activa. */
export class ConsultasDeHechosSinPartidaDrizzle implements ConsultasDeHechosSinPartida {
  /** Primero van los hechos con error o pendientes y después los eventos que nunca llegaron a hecho. */
  async listar(filtro: FiltroDeHechosSinPartida, nombres: readonly string[]): Promise<HechosSinPartidaDto> {
    const totalDeHechos = await this.contarHechos(filtro);
    const nombresAContar = filtro.codigo ? [] : nombres;
    const totalDeEventos = await this.contarEventos(filtro, nombresAContar);
    const desde = (filtro.pagina - 1) * filtro.tamano;
    const deHechos = desde < totalDeHechos ? await this.hechos(filtro, desde) : [];
    const faltan = filtro.tamano - deHechos.length;
    const deEventos =
      faltan > 0
        ? await this.eventos(filtro, nombresAContar, { desde: Math.max(0, desde - totalDeHechos), limite: faltan })
        : [];
    return { total: totalDeHechos + totalDeEventos, elementos: [...deHechos, ...deEventos] };
  }

  private async contarHechos(filtro: Rango): Promise<number> {
    const [fila] = await transaccionEnCurso().select({ total: count() }).from(hechos).where(hechosPorResolver(filtro));
    return fila?.total ?? 0;
  }

  private async contarEventos(filtro: Rango, nombres: readonly string[]): Promise<number> {
    if (nombres.length === 0) return 0;
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(registroDeEventos)
      .leftJoin(hechos, unirConHechos)
      .where(eventosSinHecho(filtro, nombres));
    return fila?.total ?? 0;
  }

  private async hechos(filtro: FiltroDeHechosSinPartida, desde: number): Promise<HechoSinPartidaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(hechos)
      .where(hechosPorResolver(filtro))
      .orderBy(asc(eq(hechos.estado, 'sin_partida')), asc(hechos.fechaDelHecho), asc(hechos.eventoId))
      .limit(filtro.tamano)
      .offset(desde);
    return filas.map((fila) => ({
      origen: 'hecho',
      eventoId: fila.eventoId,
      nombre: fila.nombre,
      fecha: fila.fechaDelHecho,
      estado: estadoDe(fila.estado),
      errorCodigo: fila.errorCodigo,
      errorDetalle: fila.errorDetalle,
    }));
  }

  private async eventos(
    filtro: Rango,
    nombres: readonly string[],
    ventana: { desde: number; limite: number },
  ): Promise<HechoSinPartidaDto[]> {
    if (nombres.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ id: registroDeEventos.id, nombre: registroDeEventos.nombre, fecha: sql<string>`${diaDelEvento}::text` })
      .from(registroDeEventos)
      .leftJoin(hechos, unirConHechos)
      .where(eventosSinHecho(filtro, nombres))
      .orderBy(asc(registroDeEventos.numero))
      .limit(ventana.limite)
      .offset(ventana.desde);
    return filas.map(({ id, nombre, fecha }) => ({
      origen: 'evento',
      eventoId: id,
      nombre,
      fecha,
      estado: 'sin_procesar',
      errorCodigo: null,
      errorDetalle: null,
    }));
  }
}
