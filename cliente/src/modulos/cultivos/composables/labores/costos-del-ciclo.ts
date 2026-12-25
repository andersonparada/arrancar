import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CostoDelCiclo, CostosDelCiclo } from '../../servicios/labores.api';
import { OPCIONES_DE_ORIGEN_DE_COSTO } from './detalles-de-labor';

/** El monto de un texto con dos decimales («-12.50»), en centavos enteros. */
export function aCentavosDeTexto(monto: string): number {
  const negativo = monto.trim().startsWith('-');
  const [enteros = '0', decimales = ''] = monto.trim().replace('-', '').split('.');
  const centavos = Number(enteros) * 100 + Number(decimales.padEnd(2, '0').slice(0, 2));
  return negativo ? -centavos : centavos;
}

/** Los centavos como texto de dos decimales para el formato de dinero. */
export const centavosATexto = (centavos: number): string => (centavos / 100).toFixed(2);

/** Cómo se llama el origen de una fila; un origen que la pantalla no conoce se muestra tal cual. */
export const nombreDeOrigen = (origen: string): string => OPCIONES_DE_ORIGEN_DE_COSTO[origen] ?? origen;

/** Lo que suma cada origen del auxiliar (las reversas ya vienen con su signo), en el orden de la primera fila de cada uno. */
export function totalesPorOrigen(filas: CostoDelCiclo[]): { origen: string; nombre: string; total: string }[] {
  const sumas = new Map<string, number>();
  for (const { origen, monto } of filas) sumas.set(origen, (sumas.get(origen) ?? 0) + aCentavosDeTexto(monto));
  return [...sumas].map(([origen, centavos]) => ({
    origen,
    nombre: nombreDeOrigen(origen),
    total: centavosATexto(centavos),
  }));
}

/**
 * «Gastado», «Pasó a bodega» y «Queda en la siembra», con las cifras del servidor, para que el total de arriba y la lista
 * se entiendan. Lo demás que mueve el costo (traslados, pérdidas, cierre) va en su renglón con signo. Vacío si no ha
 * salido nada: ahí basta con lo gastado.
 */
export function cifrasDeLoGastado(costos: CostosDelCiclo): { nombre: string; monto: string }[] {
  const [gastado, bodega, queda] = [costos.costoReal, costos.pasoABodega, costos.quedaEnElCiclo].map(aCentavosDeTexto);
  const otros = queda! - gastado! + bodega!;
  if (!bodega && !otros) return [];
  return [
    { nombre: 'Gastado', monto: costos.costoReal },
    { nombre: 'Pasó a bodega', monto: costos.pasoABodega },
    ...(otros ? [{ nombre: 'Traslados, pérdidas y cierre', monto: centavosATexto(otros) }] : []),
    { nombre: 'Queda en la siembra', monto: costos.quedaEnElCiclo },
  ];
}

/** La mano de obra que llegó tarde: dónde quedó y qué no cambió. Negativa si se anuló una planilla después del cierre. */
export function textoDeLaVariacion(monto: string): string {
  const anulada = monto.startsWith('-');
  const cuanto = formatearMonto(anulada ? monto.slice(1) : monto);
  const que = anulada ? 'Se anularon' : 'Llegaron';
  const donde = anulada ? 'siguen sumados en su costo' : 'no están sumados a su costo';
  const alReabrir = anulada ? 'se le restan' : 'entran';
  return `${que} ${cuanto} de mano de obra de planillas con la siembra ya cerrada: ${donde} y no cambian lo ya cosechado. Si la reabre, ${alReabrir}.`;
}
