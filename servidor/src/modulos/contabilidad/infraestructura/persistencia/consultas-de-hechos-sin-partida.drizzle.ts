import { and, asc, count, eq, gte, inArray, isNotNull, isNull, lte, not, or, sql, type SQL } from 'drizzle-orm';
import { registroDeEventos } from '../../../core/compartido/infraestructura/persistencia/registro-de-eventos.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HechoSinPartidaDto } from '../../aplicacion/dto/reporte.dto.js';
import type {
  ConsultasDeHechosSinPartida,
  FiltroDeHechosSinPartida,
  ListaDeHechosSinPartida,
  SaldosPorApartar,
} from '../../aplicacion/puertos/puertos-de-reportes.js';
import { hechos } from './hechos.tablas.js';
import { eventoDeSaldoQueEspera, hechoDeSaldoQueEspera, saldosDeBodegaAntesDe } from './saldos-de-bodega.consulta.js';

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

/** Lo que se lista y lo que se cuenta: las mismas condiciones para los hechos y para los eventos sin hecho. */
interface Condiciones {
  deHechos: SQL | undefined;
  deEventos: SQL | undefined;
}

/** Con un código de error no se miran los eventos (no tienen ninguno). */
function condicionesDe(filtro: Rango, nombres: readonly string[], apartar: SaldosPorApartar | null): Condiciones {
  const deEventos = filtro.codigo || nombres.length === 0 ? undefined : eventosSinHecho(filtro, nombres);
  return {
    deHechos: and(hechosPorResolver(filtro), apartar ? not(hechoDeSaldoQueEspera(apartar.antesDe)) : undefined),
    deEventos: deEventos && and(deEventos, apartar ? not(eventoDeSaldoQueEspera(apartar.antesDe)) : undefined),
  };
}

/** Las tablas tienen seguridad por empresa (RLS): solo se ven los hechos y eventos de la empresa activa. */
export class ConsultasDeHechosSinPartidaDrizzle implements ConsultasDeHechosSinPartida {
  readonly saldosDeBodegaAntesDe = saldosDeBodegaAntesDe;

  /** Primero van los hechos con error o pendientes y después los eventos que nunca llegaron a hecho. */
  async listar(
    filtro: FiltroDeHechosSinPartida,
    nombres: readonly string[],
    apartar: SaldosPorApartar | null,
  ): Promise<ListaDeHechosSinPartida> {
    const condiciones = condicionesDe(filtro, nombres, apartar);
    const totalDeHechos = await this.contarHechos(condiciones.deHechos);
    const totalDeEventos = await this.contarEventos(condiciones.deEventos);
    const desde = (filtro.pagina - 1) * filtro.tamano;
    const deHechos = desde < totalDeHechos ? await this.hechos(condiciones.deHechos, filtro.tamano, desde) : [];
    const limite = filtro.tamano - deHechos.length;
    const deEventos =
      limite > 0
        ? await this.eventos(condiciones.deEventos, { desde: Math.max(0, desde - totalDeHechos), limite })
        : [];
    const esperanLaApertura = apartar && !filtro.codigo ? await this.contarApartados(filtro, nombres, apartar) : 0;
    return { total: totalDeHechos + totalDeEventos, elementos: [...deHechos, ...deEventos], esperanLaApertura };
  }

  private async contarApartados(filtro: Rango, nombres: readonly string[], { antesDe }: SaldosPorApartar) {
    const pendientes = await this.contarHechos(and(hechosPorResolver(filtro), hechoDeSaldoQueEspera(antesDe)));
    const sinHecho = and(eventosSinHecho(filtro, nombres), eventoDeSaldoQueEspera(antesDe));
    return pendientes + (await this.contarEventos(sinHecho));
  }

  private async contarHechos(donde: SQL | undefined): Promise<number> {
    const [fila] = await transaccionEnCurso().select({ total: count() }).from(hechos).where(donde);
    return fila?.total ?? 0;
  }

  private async contarEventos(donde: SQL | undefined): Promise<number> {
    if (!donde) return 0;
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(registroDeEventos)
      .leftJoin(hechos, unirConHechos)
      .where(donde);
    return fila?.total ?? 0;
  }

  private async hechos(donde: SQL | undefined, limite: number, desde: number): Promise<HechoSinPartidaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(hechos)
      .where(donde)
      .orderBy(asc(eq(hechos.estado, 'sin_partida')), asc(hechos.fechaDelHecho), asc(hechos.eventoId))
      .limit(limite)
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
    donde: SQL | undefined,
    ventana: { desde: number; limite: number },
  ): Promise<HechoSinPartidaDto[]> {
    if (!donde) return [];
    const filas = await transaccionEnCurso()
      .select({ id: registroDeEventos.id, nombre: registroDeEventos.nombre, fecha: sql<string>`${diaDelEvento}::text` })
      .from(registroDeEventos)
      .leftJoin(hechos, unirConHechos)
      .where(donde)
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
