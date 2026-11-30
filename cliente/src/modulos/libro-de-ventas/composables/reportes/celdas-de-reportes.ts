import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { etiquetaDelMes } from './datos-del-reporte';
import type { Celda, TipoDeColumna } from './tablas-de-reportes';

/** Cómo se escribe una celda según el tipo de su columna; lo vacío se ve como un guion. */
export function textoDeCelda(tipo: TipoDeColumna, valor: Celda | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  switch (tipo) {
    case 'dinero':
      return formatearMonto(valor);
    case 'fecha':
      return formatearFecha(String(valor));
    case 'mes':
      return etiquetaDelMes(String(valor));
    case 'porcentaje':
      return `${valor} %`;
    default:
      return String(valor);
  }
}

/** Las cifras (dinero, enteros y porcentajes) se alinean a la derecha. */
export const esNumerica = (tipo: TipoDeColumna): boolean =>
  tipo === 'dinero' || tipo === 'entero' || tipo === 'porcentaje';

/** Un monto negativo se pinta en rojo (notas de crédito). */
export const esNegativa = (tipo: TipoDeColumna, valor: Celda | undefined): boolean =>
  tipo === 'dinero' && typeof valor === 'string' && valor.startsWith('-') && Number(valor) !== 0;
