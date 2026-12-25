import { and, eq, lte, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaDeLibro, RangoDeFechas } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type { TipoDePartida } from '../../dominio/tipos-de-partida.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { terceroVisible } from './lectura-reservada.js';
import { partidas } from './partidas.tablas.js';

/** Las columnas que una línea de libro lee de la línea, su partida y la cuenta. */
export const columnasDeLineaDeLibro = {
  cuentaId: lineasDePartida.cuentaId,
  partidaId: partidas.id,
  numero: partidas.numero,
  numeroDeDiario: partidas.numeroDeDiario,
  fecha: partidas.fecha,
  tipo: partidas.tipo,
  glosa: partidas.glosa,
  descripcion: lineasDePartida.descripcion,
  debe: lineasDePartida.debe,
  haber: lineasDePartida.haber,
  terceroId: terceroVisible,
};

interface FilaDeLineaDeLibro {
  cuentaId: string;
  partidaId: string;
  numero: number | null;
  numeroDeDiario: number | null;
  fecha: string;
  tipo: TipoDePartida;
  glosa: string;
  descripcion: string | null;
  debe: string;
  haber: string;
  terceroId: string | null;
  tercero?: string | null;
}

export function lineaDeLibro(fila: FilaDeLineaDeLibro): LineaDeLibro {
  const { debe, haber, numero, ...resto } = fila;
  return { ...resto, numero: numero ?? 0, debeCentavos: aCentavos(debe), haberCentavos: aCentavos(haber) };
}

/**
 * El saldo inicial con signo al `desde`: todo lo anterior, de balance y de resultados. Las cuentas de resultados de un
 * ejercicio ya cerrado suman cero (su partida de cierre las llevó al patrimonio); las de uno aún sin cerrar siguen
 * arrastrando su saldo, para que el balance cuadre mientras no se cierre.
 */
export const inicialDe = (rango: RangoDeFechas): SQL<string> =>
  sql<string>`coalesce(sum(case when not (${desdeDelRango(rango)}) then ${lineasDePartida.debe} - ${lineasDePartida.haber} else 0 end), 0)`;

/** Todo lo que se movió antes del rango, sin que el Debe reste al Haber. */
export const movidoAntesDe = (rango: RangoDeFechas): SQL<string> =>
  sql<string>`coalesce(sum(case when not (${desdeDelRango(rango)}) then ${lineasDePartida.debe} + ${lineasDePartida.haber} else 0 end), 0)`;

const sumaDelRango = (columna: PgColumn, rango: RangoDeFechas): SQL<string> =>
  sql<string>`coalesce(sum(case when ${desdeDelRango(rango)} and ${hastaDelRango(rango)} then ${columna} else 0 end), 0)`;

export const debeDelRango = (rango: RangoDeFechas) => sumaDelRango(lineasDePartida.debe, rango);
export const haberDelRango = (rango: RangoDeFechas) => sumaDelRango(lineasDePartida.haber, rango);

/** Posición de la partida en el tiempo: su fecha y, a igual fecha, si es del período 13 (que va después de diciembre). */
const posicionDeLaPartida = sql`(${partidas.fecha}, ${partidas.mes} = 13)`;

/** La partida es del inicio del rango en adelante (por período, si el rango lo pide). */
export function desdeDelRango({ desde, porPeriodo }: RangoDeFechas): SQL {
  if (!porPeriodo) return sql`${partidas.fecha} >= ${desde}::date`;
  return sql`${posicionDeLaPartida} >= (${desde}::date, ${porPeriodo.desdeEsCierre}::boolean)`;
}

/** La partida es del fin del rango hacia atrás (por período, si el rango lo pide). */
export function hastaDelRango({ hasta, porPeriodo }: RangoDeFechas): SQL {
  if (!porPeriodo) return sql`${partidas.fecha} <= ${hasta}::date`;
  return sql`${posicionDeLaPartida} <= (${hasta}::date, ${porPeriodo.hastaEsCierre}::boolean)`;
}

/** Las contabilizadas hasta el fin del rango. */
export const contabilizadasHastaElFinDe = (rango: RangoDeFechas): SQL | undefined =>
  and(eq(partidas.estado, 'contabilizada'), hastaDelRango(rango));

/** Las líneas de partidas contabilizadas hasta una fecha, con su cuenta. */
export const contabilizadasHasta = (hasta: string): SQL | undefined =>
  and(eq(partidas.estado, 'contabilizada'), lte(partidas.fecha, hasta));

/** El orden del Diario (V-1): fecha, las aperturas primero y el número; luego la línea. */
export const ordenDelDiario = [
  partidas.ejercicio,
  partidas.mes,
  partidas.fecha,
  sql`(${partidas.tipo} <> 'apertura')`,
  partidas.numero,
  lineasDePartida.numero,
];
