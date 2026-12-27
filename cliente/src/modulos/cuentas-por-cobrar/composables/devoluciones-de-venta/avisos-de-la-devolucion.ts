/**
 * Lo que el servidor avisó al registrar la devolución (lo fiscal de su nota) queda fijo en la constancia: al leerla de
 * nuevo ya no viene y un mensaje que se cierra solo se pierde. Vive fuera de la página porque al registrar se abre otra.
 */
import { reactive } from 'vue';

const porDevolucion = reactive(new Map<string, string[]>());

export function dejarAvisosDeLaDevolucion(devolucionId: string, avisos: string[] = []): void {
  if (avisos.length > 0) porDevolucion.set(devolucionId, avisos);
}

export const avisosDeLaDevolucion = (devolucionId: string): string[] => porDevolucion.get(devolucionId) ?? [];

/** Al anular, lo que se avisó al registrar deja de venir al caso. */
export const olvidarAvisosDeLaDevolucion = (devolucionId: string): void => void porDevolucion.delete(devolucionId);
