import type { TipoDte } from '../tipos-de-documento.js';
import { COLUMNAS_DE_DINERO, type FilaDelLibro, type MontosDelLibro } from './fila-del-libro.js';

export interface ResumenPorTipoDte {
  tipoDte: TipoDte | null;
  cantidad: number;
  total: number;
}

/** Los totales del mes: por columna, por código DTE y las cuentas de la declaración. */
export interface ResumenDelLibro {
  totales: MontosDelLibro;
  porTipoDte: ResumenPorTipoDte[];
  /** Σ del IVA de facturas y notas (la de crédito resta, la de débito suma): el débito fiscal del período. */
  debitoFiscalDelPeriodo: number;
  /** Facturas y notas vigentes que cuentan como operaciones de la declaración. */
  cantidadDeOperaciones: number;
  /** Σ del total de esas operaciones, con las notas de crédito restando. */
  montoDeOperaciones: number;
  anulados: number;
}

function totalesDe(filas: FilaDelLibro[]): MontosDelLibro {
  const totales = Object.fromEntries(COLUMNAS_DE_DINERO.map((columna) => [columna, 0])) as unknown as MontosDelLibro;
  for (const fila of filas) for (const columna of COLUMNAS_DE_DINERO) totales[columna] += fila[columna];
  return totales;
}

function porTipoDte(filas: FilaDelLibro[]): ResumenPorTipoDte[] {
  const grupos = new Map<TipoDte | null, ResumenPorTipoDte>();
  for (const fila of filas) {
    const grupo = grupos.get(fila.tipoDte) ?? { tipoDte: fila.tipoDte, cantidad: 0, total: 0 };
    grupos.set(fila.tipoDte, { ...grupo, cantidad: grupo.cantidad + 1, total: grupo.total + fila.total });
  }
  return [...grupos.values()].sort((a, b) => (a.tipoDte ?? '').localeCompare(b.tipoDte ?? ''));
}

/** Arma el resumen mensual con las filas ya repartidas y con signo. */
export function resumenDelLibro(filas: FilaDelLibro[]): ResumenDelLibro {
  const totales = totalesDe(filas);
  const operaciones = filas.filter((fila) => fila.esOperacion);
  return {
    totales,
    porTipoDte: porTipoDte(filas),
    debitoFiscalDelPeriodo: totales.ivaDebito,
    cantidadDeOperaciones: operaciones.length,
    montoDeOperaciones: operaciones.reduce((suma, fila) => suma + fila.total, 0),
    anulados: filas.filter((fila) => fila.anulado).length,
  };
}
