import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { CeldaDeReporte, FilaDeReporte } from '../dto/reporte.dto.js';

/** Suma en centavos enteros (nunca decimales) las columnas de dinero que se totalizan; `null` si no hay ninguna. */
export function totalesDe(filas: FilaDeReporte[], claves: string[]): FilaDeReporte | null {
  if (claves.length === 0) return null;
  const sumas = claves.map((clave): [string, CeldaDeReporte] => [
    clave,
    deCentavos(filas.reduce((suma, fila) => suma + aCentavos(String(fila[clave] ?? '0')), 0)),
  ]);
  return Object.fromEntries(sumas);
}

/** El total de una columna con celdas sin calcular sería parcial: sale vacío. */
export const sinLosIncompletos = (totales: FilaDeReporte | null, claves: string[]): FilaDeReporte | null =>
  totales &&
  Object.fromEntries(Object.entries(totales).map(([clave, total]) => [clave, claves.includes(clave) ? null : total]));
