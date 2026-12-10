import type { CostoDelCiclo } from '../../servicios/labores.api';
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
