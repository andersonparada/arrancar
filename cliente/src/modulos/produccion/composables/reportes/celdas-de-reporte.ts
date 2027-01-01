import { formatearCantidad, formatearFecha, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CeldaDeReporte, ColumnaDeReporte, TablaDeReporte, FilaDeReporte } from '../../servicios/reportes.api';

const FORMATOS: Record<ColumnaDeReporte['tipo'], (celda: string | number) => string> = {
  texto: String,
  entero: String,
  dinero: (celda) => formatearMonto(celda),
  cantidad: (celda) => formatearCantidad(celda),
  porcentaje: (celda) => `${celda} %`,
  fecha: (celda) => formatearFecha(String(celda)),
  mes: (celda) => formatearMes(String(celda)),
};

/** Lo que se muestra de una celda; la raya dice que esa cifra no se calculó. */
export function textoDeCelda({ tipo }: ColumnaDeReporte, celda: CeldaDeReporte | undefined): string {
  if (celda === null || celda === undefined || celda === '') return '—';
  return FORMATOS[tipo](celda);
}

export const esNumerica = ({ tipo }: ColumnaDeReporte): boolean => !['texto', 'fecha', 'mes'].includes(tipo);

/** Para que las frases no se partan palabra por palabra al deslizar la tabla; en papel se acomodan solas. */
const ANCHOS: Record<string, string> = {
  receta: 'min-w-40 print:min-w-0',
  medida: 'min-w-40 print:min-w-0',
  diferencia: 'min-w-36 print:min-w-0',
  resultado: 'whitespace-nowrap print:whitespace-normal',
};

export const anchoDe = ({ clave }: ColumnaDeReporte): string => ANCHOS[clave] ?? '';

export interface FilaDeVista {
  celdas: FilaDeReporte;
  esTotal: boolean;
}

/** Las filas y, al final, la de totales. */
export const filasDeVista = ({ filas, totales }: TablaDeReporte): FilaDeVista[] => [
  ...filas.map((celdas) => ({ celdas, esTotal: false })),
  ...(totales ? [{ celdas: totales, esTotal: true }] : []),
];

/** En el celular y en los totales solo salen las cifras que hay; la primera columna es el título de la tarjeta. */
export const columnasDeLaTarjeta = (columnas: ColumnaDeReporte[], fila: FilaDeVista): ColumnaDeReporte[] =>
  columnas.slice(1).filter((columna) => (fila.celdas[columna.clave] ?? null) !== null);

export const sinDatos = ({ filas, secciones }: { filas: unknown[]; secciones: { filas: unknown[] }[] }): boolean =>
  filas.length === 0 && secciones.every((seccion) => seccion.filas.length === 0);
