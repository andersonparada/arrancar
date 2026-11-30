import { and, asc, between, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaDelDiarioDto, PartidaDelDiarioDto } from '../../aplicacion/dto/reporte.dto.js';
import type { ConsultasDelDiarioPorMeses } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { lineasDelDiarioDe } from './lineas-del-diario.drizzle.js';
import { partidas } from './partidas.tablas.js';

type Fila = Pick<
  typeof partidas.$inferSelect,
  'id' | 'numero' | 'numeroDeDiario' | 'fecha' | 'mes' | 'tipo' | 'estado' | 'glosa' | 'total'
>;

const aPartidaDelDiario = (fila: Fila, lineas: LineaDelDiarioDto[]): PartidaDelDiarioDto => ({
  id: fila.id,
  numero: fila.numero ?? 0,
  numeroDeDiario: fila.numeroDeDiario,
  fecha: fila.fecha,
  mes: fila.mes,
  tipo: fila.tipo,
  anulada: fila.estado === 'anulada',
  glosa: fila.glosa,
  total: fila.total,
  lineas,
});

const delRango = (datos: { ejercicio: number; desdeMes: number; hastaMes: number }) =>
  and(
    eq(partidas.ejercicio, datos.ejercicio),
    between(partidas.mes, datos.desdeMes, datos.hastaMes),
    inArray(partidas.estado, ['contabilizada', 'anulada']),
  );

/**
 * Las partidas contabilizadas y anuladas de un rango de meses del ejercicio, en el orden de V-1: por mes, fecha, las
 * aperturas primero y el número. Se filtra por el mes de la partida (no por su fecha) para que el 13 no se mezcle con
 * diciembre. La tabla tiene seguridad por empresa (RLS).
 */
export class ConsultasDelDiarioPorMesesDrizzle implements ConsultasDelDiarioPorMeses {
  async partidas(datos: {
    ejercicio: number;
    desdeMes: number;
    hastaMes: number;
    tope: number;
  }): Promise<PartidaDelDiarioDto[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: partidas.id,
        numero: partidas.numero,
        numeroDeDiario: partidas.numeroDeDiario,
        fecha: partidas.fecha,
        mes: partidas.mes,
        tipo: partidas.tipo,
        estado: partidas.estado,
        glosa: partidas.glosa,
        total: partidas.total,
      })
      .from(partidas)
      .where(delRango(datos))
      .orderBy(asc(partidas.mes), asc(partidas.fecha), asc(sql`(${partidas.tipo} <> 'apertura')`), asc(partidas.numero))
      .limit(datos.tope + 1);
    const lineas = await lineasDelDiarioDe(filas.map(({ id }) => id));
    return filas.map((fila) => aPartidaDelDiario(fila, lineas.get(fila.id) ?? []));
  }
}
