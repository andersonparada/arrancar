import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  EmpresaDelReporte,
  FilaDeReporte,
  FiltroDeReporte,
  ReporteTabular,
  SeccionDeReporte,
} from '../dto/reporte.dto.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';
import type { LecturaDeReporte, SeccionLeida } from './lectura-de-reporte.js';

/** Sin ver costos, un reporte que no es todo dinero sale sin sus columnas de dinero. */
const sinDinero = (columnas: ColumnaDeReporte[], verCostos: boolean): ColumnaDeReporte[] =>
  verCostos ? columnas : columnas.filter((columna) => columna.tipo !== 'dinero');

/** Deja en la fila solo las columnas del reporte, con las celdas ausentes en `null`. */
const filaConColumnas = (fila: FilaDeReporte, columnas: ColumnaDeReporte[]): FilaDeReporte =>
  Object.fromEntries(columnas.map(({ clave }) => [clave, fila[clave] ?? null]));

/** Suma en centavos enteros (nunca decimales) las columnas de dinero que el reporte totaliza. */
function totalesDe(filas: FilaDeReporte[], claves: string[]): FilaDeReporte | null {
  if (claves.length === 0) return null;
  const sumas = claves.map((clave): [string, CeldaDeReporte] => [
    clave,
    deCentavos(filas.reduce((suma, fila) => suma + aCentavos(String(fila[clave] ?? '0')), 0)),
  ]);
  return Object.fromEntries(sumas);
}

/** El total de una columna con celdas sin calcular sería parcial: sale vacío. */
const sinLosIncompletos = (totales: FilaDeReporte | null, claves: string[]): FilaDeReporte | null =>
  totales &&
  Object.fromEntries(Object.entries(totales).map(([clave, total]) => [clave, claves.includes(clave) ? null : total]));

function seccionVisible(seccion: SeccionLeida, verCostos: boolean): SeccionDeReporte {
  const { sumar = [], sinTotal = [], ...resto } = seccion;
  const columnas = sinDinero(resto.columnas, verCostos);
  const filas = resto.filas.map((fila) => filaConColumnas(fila, columnas));
  const claves = sumar.filter((clave) => columnas.some((c) => c.clave === clave));
  const totales = filas.length > 0 ? sinLosIncompletos(totalesDe(filas, claves), sinTotal) : null;
  return { ...resto, columnas, filas, totales };
}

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
