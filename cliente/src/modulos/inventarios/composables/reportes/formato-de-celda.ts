import {
  formatearCantidadDeInventario,
  formatearCostoUnitario,
  formatearFecha,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import type { CeldaDeReporte, ColumnaDeReporte, TipoDeColumnaDeReporte } from '../../servicios/reportes.api';

const FORMATOS: Record<TipoDeColumnaDeReporte, (celda: string | number) => string> = {
  texto: String,
  fecha: (celda) => formatearFecha(String(celda)),
  cantidad: formatearCantidadDeInventario,
  costo: formatearCostoUnitario,
  dinero: formatearMonto,
  entero: (celda) => Number(celda).toLocaleString('es-GT'),
};

/** Lo que se ve en una celda: fechas, cantidades (4 decimales), costos (6) y montos con el formato de la empresa. */
export function formatearCelda(celda: CeldaDeReporte | undefined, columna: ColumnaDeReporte, esTotal: boolean): string {
  if (celda === undefined || celda === null || celda === '') return esTotal ? '' : '—';
  return FORMATOS[columna.tipo](celda);
}
