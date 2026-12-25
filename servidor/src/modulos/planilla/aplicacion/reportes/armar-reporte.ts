import type { ColumnaDeReporte, FilaDeReporte, FiltroDeReporte, ReporteTabular } from '../dto/reporte.dto.js';
import type { EmpresaParaImprimir } from '../dto/impresion.dto.js';
import {
  comoLectura,
  totalesDe,
  totalesDeCantidades,
  type DefinicionDeReporte,
  type LecturaDeReporte,
} from './definicion-de-reporte.js';

/** Sin ver montos, un reporte que no es todo dinero sale sin sus columnas de dinero. */
function columnasVisibles(
  definicion: DefinicionDeReporte,
  { verMontos, sinColumnas = [] }: { verMontos: boolean; sinColumnas?: string[] },
): ColumnaDeReporte[] {
  const conPermiso = verMontos
    ? definicion.columnas
    : definicion.columnas.filter((columna) => columna.tipo !== 'dinero');
  return conPermiso.filter(({ clave }) => !sinColumnas.includes(clave));
}

/** Deja en la fila solo las columnas del reporte, con las celdas ausentes en `null`. */
function filaConColumnas(fila: FilaDeReporte, columnas: ColumnaDeReporte[]): FilaDeReporte {
  return Object.fromEntries(columnas.map(({ clave }) => [clave, fila[clave] ?? null]));
}

/** La fila de totales: el dinero y, aparte, los días u horas, solo de las columnas que se entregan. */
function totalesDelReporte(
  definicion: DefinicionDeReporte,
  filas: FilaDeReporte[],
  columnas: ColumnaDeReporte[],
): FilaDeReporte | null {
  const visible = (clave: string) => columnas.some((columna) => columna.clave === clave);
  const dinero = totalesDe(filas, definicion.sumar.filter(visible));
  const cantidades = (definicion.sumarCantidades ?? []).filter(visible);
  if (cantidades.length === 0) return dinero;
  return { ...dinero, ...totalesDeCantidades(filas, cantidades) };
}

export interface EntradaDelReporte {
  definicion: DefinicionDeReporte;
  lectura: FilaDeReporte[] | LecturaDeReporte;
  empresa: EmpresaParaImprimir;
  filtro: FiltroDeReporte;
  verMontos: boolean;
}

/** Arma el reporte que se entrega: columnas que el usuario puede ver, filas completas y la suma de cada columna. */
export function armarReporte({ definicion, lectura, empresa, filtro, verMontos }: EntradaDelReporte): ReporteTabular {
  const { filas, sinColumnas, notas = [], secciones = [] } = comoLectura(lectura);
  const columnas = columnasVisibles(definicion, { verMontos, ...(sinColumnas ? { sinColumnas } : {}) });
  const visibles = filas.map((fila) => filaConColumnas(fila, columnas));
  return {
    clave: definicion.clave,
    titulo: definicion.titulo,
    empresa,
    ...filtro,
    columnas,
    filas: visibles,
    totales: totalesDelReporte(definicion, visibles, columnas),
    secciones,
    notas: [...definicion.notas, ...notas],
  };
}
