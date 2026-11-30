import { formatearCantidad, formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { nombreDeMes } from './meses';
import type { TipoDeCelda, TotalDeReporte } from './tipos-de-reporte';

/** Cómo se lee un valor del reporte: dinero con su formato, fechas de la empresa y una raya cuando no hay nada. */
export function formatearCelda(valor: unknown, tipo: TipoDeCelda): string {
  if (valor === null || valor === undefined || valor === '') return formatearTexto(null);
  if (tipo === 'monto') return formatearMonto(String(valor));
  if (tipo === 'numero') return formatearCantidad(Number(valor), undefined, 0);
  if (tipo === 'fecha') return formatearFecha(String(valor));
  if (tipo === 'mes') return nombreDeMes(String(valor));
  return formatearTexto(String(valor));
}

/** Lo que se alinea a la derecha: las cifras. */
export const esCifra = (tipo: TipoDeCelda): boolean => tipo === 'monto' || tipo === 'numero';

/** Los totales de arriba del reporte, ya escritos como se leen. */
export const totalesParaMostrar = (totales: TotalDeReporte[]): { etiqueta: string; valor: string }[] =>
  totales.map((total) => ({ etiqueta: total.etiqueta, valor: formatearCelda(total.valor, total.tipo) }));
