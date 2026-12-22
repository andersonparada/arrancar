import type {
  ColumnaDeReporte,
  EmpresaDelReporte,
  FilaDeReporte,
  FiltroDeReporte,
  ReporteTabular,
  SeccionDeReporte,
  SubtotalesDeSeccion,
} from '../dto/reporte.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import type { LecturaDeReporte, SeccionLeida } from './lectura-de-reporte.js';
import { sinLosIncompletos, totalesDe } from './totales-de-filas.js';

/** Sin ver costos, un reporte que no es todo dinero sale sin sus columnas de dinero. */
const sinDinero = (columnas: ColumnaDeReporte[], verCostos: boolean): ColumnaDeReporte[] =>
  verCostos ? columnas : columnas.filter((columna) => columna.tipo !== 'dinero');

/** Deja en la fila solo las columnas del reporte, con las celdas ausentes en `null`. */
const filaConColumnas = (fila: FilaDeReporte, columnas: ColumnaDeReporte[]): FilaDeReporte =>
  Object.fromEntries(columnas.map(({ clave }) => [clave, fila[clave] ?? null]));

function seccionVisible(seccion: SeccionLeida, verCostos: boolean): SeccionDeReporte {
  const { sumar = [], sinTotal = [], subtotales, ...resto } = seccion;
  const columnas = sinDinero(resto.columnas, verCostos);
  const filas = resto.filas.map((fila) => filaConColumnas(fila, columnas));
  const claves = sumar.filter((clave) => columnas.some((c) => c.clave === clave));
  const totales = filas.length > 0 ? sinLosIncompletos(totalesDe(filas, claves), sinTotal) : null;
  return { ...resto, columnas, filas, totales, ...conSubtotales(subtotales, columnas) };
}

/** Los subtotales llevan las mismas columnas que las filas. */
const conSubtotales = (subtotales: SubtotalesDeSeccion | undefined, columnas: ColumnaDeReporte[]) =>
  subtotales
    ? { subtotales: { ...subtotales, filas: subtotales.filas.map((fila) => filaConColumnas(fila, columnas)) } }
    : {};

export interface EntradaDelReporte {
  definicion: DefinicionDeReporte;
  lectura: LecturaDeReporte;
  empresa: EmpresaDelReporte;
  filtro: FiltroDeReporte;
  verCostos: boolean;
  notas: string[];
}

/** Arma el reporte que se entrega: columnas que el usuario puede ver, filas completas y la suma de cada columna. */
export function armarReporte({
  definicion,
  lectura,
  empresa,
  filtro,
  verCostos,
  notas,
}: EntradaDelReporte): ReporteTabular {
  const columnas = sinDinero(lectura.columnas ?? definicion.columnas, verCostos);
  const filas = lectura.filas.map((fila) => filaConColumnas(fila, columnas));
  const claves = definicion.sumar.filter((clave) => columnas.some((c) => c.clave === clave));
  return {
    clave: definicion.clave,
    titulo: definicion.titulo,
    empresa,
    ...filtro,
    columnas,
    filas,
    totales: sinLosIncompletos(totalesDe(filas, claves), lectura.sinTotal ?? []),
    secciones: (lectura.secciones ?? []).map((seccion) => seccionVisible(seccion, verCostos)),
    notas: [...definicion.notas, ...(lectura.notas ?? []), ...notas],
  };
}
