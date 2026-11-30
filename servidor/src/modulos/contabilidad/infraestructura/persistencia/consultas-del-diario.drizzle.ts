import { and, asc, between, count, eq, inArray, sql, sum } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DiarioDto, LineaDelDiarioDto, PartidaDelDiarioDto } from '../../aplicacion/dto/reporte.dto.js';
import type { ConsultasDelDiario, FiltroDelDiario } from '../../aplicacion/puertos/puertos-de-reportes.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const delFiltro = (filtro: FiltroDelDiario) =>
  and(
    inArray(partidas.estado, ['contabilizada', 'anulada']),
    between(partidas.fecha, filtro.desde, filtro.hasta),
    filtro.tipo ? eq(partidas.tipo, filtro.tipo) : undefined,
  );

type FilaDePartida = Awaited<ReturnType<ConsultasDelDiarioDrizzle['partidas']>>[number];

function partidaDelDiario(fila: FilaDePartida, lineas: LineaDelDiarioDto[]): PartidaDelDiarioDto {
  return {
    id: fila.id,
    numero: fila.numero ?? 0,
    numeroDeDiario: fila.numeroDeDiario,
    fecha: fila.fecha,
    tipo: fila.tipo,
    anulada: fila.estado === 'anulada',
    glosa: fila.glosa,
    total: fila.total,
    lineas,
  };
}

/** Las tablas tienen seguridad por empresa (RLS): solo se ve el Diario de la empresa activa. */
export class ConsultasDelDiarioDrizzle implements ConsultasDelDiario {
  async listar(filtro: FiltroDelDiario): Promise<DiarioDto> {
    const filas = await this.partidas(filtro);
    const lineas = await this.lineasDe(filas.map(({ id }) => id));
    return {
      partidas: filas.map((fila) => partidaDelDiario(fila, lineas.get(fila.id) ?? [])),
      total: await this.contar(filtro),
      ...(await this.sumas(filtro)),
    };
  }

  private async contar(filtro: FiltroDelDiario): Promise<number> {
    const [fila] = await transaccionEnCurso().select({ total: count() }).from(partidas).where(delFiltro(filtro));
    return fila?.total ?? 0;
  }

  /** Lo que suman las contabilizadas del rango: una anulada no cuenta aunque se quede en el Diario. */
  private async sumas(filtro: FiltroDelDiario): Promise<{ debe: string; haber: string }> {
    const [fila] = await transaccionEnCurso()
      .select({ debe: sum(lineasDePartida.debe), haber: sum(lineasDePartida.haber) })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(delFiltro(filtro), eq(partidas.estado, 'contabilizada')));
    return { debe: deCentavos(aCentavos(fila?.debe ?? '0')), haber: deCentavos(aCentavos(fila?.haber ?? '0')) };
  }

  private partidas(filtro: FiltroDelDiario) {
    return transaccionEnCurso()
      .select({
        id: partidas.id,
        numero: partidas.numero,
        numeroDeDiario: partidas.numeroDeDiario,
        fecha: partidas.fecha,
        tipo: partidas.tipo,
        estado: partidas.estado,
        glosa: partidas.glosa,
        total: partidas.total,
      })
      .from(partidas)
      .where(delFiltro(filtro))
      .orderBy(
        asc(partidas.ejercicio),
        asc(partidas.mes),
        asc(partidas.fecha),
        asc(sql`(${partidas.tipo} <> 'apertura')`),
        asc(partidas.numero),
      )
      .limit(filtro.tamano)
      .offset((filtro.pagina - 1) * filtro.tamano);
  }

  private async lineasDe(partidaIds: readonly string[]): Promise<Map<string, LineaDelDiarioDto[]>> {
    const porPartida = new Map<string, LineaDelDiarioDto[]>();
    if (partidaIds.length === 0) return porPartida;
    const filas = await transaccionEnCurso()
      .select({
        partidaId: lineasDePartida.partidaId,
        numero: lineasDePartida.numero,
        cuentaId: lineasDePartida.cuentaId,
        cuentaCodigo: cuentas.codigo,
        cuentaNombre: cuentas.nombre,
        debe: lineasDePartida.debe,
        haber: lineasDePartida.haber,
        descripcion: lineasDePartida.descripcion,
      })
      .from(lineasDePartida)
      .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
      .where(inArray(lineasDePartida.partidaId, [...partidaIds]))
      .orderBy(asc(lineasDePartida.partidaId), asc(lineasDePartida.numero));
    for (const { partidaId, ...linea } of filas) {
      porPartida.set(partidaId, [...(porPartida.get(partidaId) ?? []), linea]);
    }
    return porPartida;
  }
}
