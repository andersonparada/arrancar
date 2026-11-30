import { and, eq, lte, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaDeLibro, RangoDeFechas } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type { TipoDePartida } from '../../dominio/tipos-de-partida.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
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
  terceroId: lineasDePartida.terceroId,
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
}

export function lineaDeLibro(fila: FilaDeLineaDeLibro): LineaDeLibro {
  const { debe, haber, numero, ...resto } = fila;
  return { ...resto, numero: numero ?? 0, debeCentavos: aCentavos(debe), haberCentavos: aCentavos(haber) };
}

/**
 * El saldo inicial con signo al `desde`: las cuentas de balance arrastran todo lo anterior y las de resultados solo
 * lo de su ejercicio (lo de años anteriores se cerró contra el patrimonio).
 */
export const inicialDe = ({ desde }: RangoDeFechas): SQL<string> => {
  const ejercicio = Number(desde.slice(0, 4));
  return sql<string>`coalesce(sum(case when ${partidas.fecha} < ${desde}::date and (${cuentas.tipo} = 'balance' or ${partidas.ejercicio} = ${ejercicio}) then ${lineasDePartida.debe} - ${lineasDePartida.haber} else 0 end), 0)`;
};

const sumaDelRango = (columna: PgColumn, { desde, hasta }: RangoDeFechas): SQL<string> =>
  sql<string>`coalesce(sum(case when ${partidas.fecha} between ${desde}::date and ${hasta}::date then ${columna} else 0 end), 0)`;

export const debeDelRango = (rango: RangoDeFechas) => sumaDelRango(lineasDePartida.debe, rango);
export const haberDelRango = (rango: RangoDeFechas) => sumaDelRango(lineasDePartida.haber, rango);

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
