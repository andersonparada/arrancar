import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CeldaDeVista, ColumnaDeVista, FilaDeVista, TipoDeColumna } from './vista-de-reporte';

const ES_FECHA = /^\d{4}-\d{2}-\d{2}/;

const decimales = (valor: number, maximo: number): string =>
  valor.toLocaleString('es-GT', { minimumFractionDigits: 0, maximumFractionDigits: maximo });

const FORMATOS: Record<TipoDeColumna, (celda: string | number | boolean) => string> = {
  texto: String,
  // «Sigue en la finca» u otro texto en una columna de fecha se deja como viene.
  fecha: (celda) => (ES_FECHA.test(String(celda)) ? formatearFecha(String(celda)) : String(celda)),
  entero: (celda) => decimales(Number(celda), 0),
  decimal: (celda) => decimales(Number(celda), 2),
  porcentaje: (celda) => `${decimales(Number(celda), 2)} %`,
  siNo: (celda) => (celda ? 'Sí' : 'No'),
  monto: (celda) => formatearMonto(Number(celda)),
};

/** Lo que se ve en una celda: fechas, enteros y decimales con el formato de la empresa; sin dato, un guion. */
export function formatearCelda(celda: CeldaDeVista, tipo: TipoDeColumna, esTotal = false): string {
  if (celda === undefined || celda === null || celda === '') return esTotal ? '' : '—';
  return FORMATOS[tipo](celda);
}

/** La celda de una fila: un monto se escribe en la moneda de su fila (la celda `moneda`; sin ella, quetzales). */
export function formatearCeldaDeFila(fila: FilaDeVista, { clave, tipo }: ColumnaDeVista, esTotal = false): string {
  const celda = fila.celdas[clave];
  const moneda = fila.celdas.moneda;
  if (tipo === 'monto' && typeof celda === 'number' && moneda) return formatearMonto(celda, String(moneda));
  return formatearCelda(celda, tipo, esTotal);
}

/** Las cifras van a la derecha para que se lean en columna. */
export const esColumnaNumerica = (tipo: TipoDeColumna): boolean =>
  ['entero', 'decimal', 'porcentaje', 'monto'].includes(tipo);
