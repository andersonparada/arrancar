import type { AsistenteDeJornada } from '../../servicios/jornadas.api';

/**
 * Al corregir una jornada repartida se anula y se registra otra: aquí pasan sus personas a la pantalla de repartir de la
 * nueva. Solo en memoria: al recargar la página se pierde y se vuelven a marcar.
 */
const propuestas = new Map<string, AsistenteDeJornada[]>();

export function proponerReparto(jornadaId: string, asistentes: AsistenteDeJornada[]): void {
  if (asistentes.length) propuestas.set(jornadaId, asistentes);
}

export const propuestaDe = (jornadaId: string): AsistenteDeJornada[] => propuestas.get(jornadaId) ?? [];

export const olvidarPropuesta = (jornadaId: string): boolean => propuestas.delete(jornadaId);
