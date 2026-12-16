import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  FiltroDeReporte,
  ReporteTabular,
} from '../dto/reporte.dto.js';
import type { EmpresaParaImprimir } from '../dto/impresion.dto.js';
import { comoLectura, type DefinicionDeReporte, type LecturaDeReporte } from './definicion-de-reporte.js';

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

/** Suma en centavos enteros (nunca decimales) las columnas de dinero que el reporte totaliza. */
function totalesDe(filas: FilaDeReporte[], claves: string[]): FilaDeReporte | null {
  if (claves.length === 0) return null;
  const sumas = claves.map((clave): [string, CeldaDeReporte] => [
    clave,
    deCentavos(filas.reduce((suma, fila) => suma + aCentavos(String(fila[clave] ?? '0')), 0)),
  ]);
  return Object.fromEntries(sumas);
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
  const claves = definicion.sumar.filter((clave) => columnas.some((c) => c.clave === clave));
  return {
    clave: definicion.clave,
    titulo: definicion.titulo,
    empresa,
    ...filtro,
    columnas,
    filas: visibles,
    totales: totalesDe(visibles, claves),
    secciones,
    notas: [...definicion.notas, ...notas],
  };
}
