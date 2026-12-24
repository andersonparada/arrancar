import { conJornal, conSueldo, type PersonaDelDia, type PersonaPartida } from './persona-del-dia.js';
import type { RenglonDeLaPersona } from './persona-del-dia.js';

/** Lo que se sabe se paga; lo que no, se guarda y espera (PL-DIA §1.2). Nunca se paga cero ni un precio común. */
export type PrecioQueFalta = 'sin_precio' | 'sin_jornal';

/**
 * A quien tiene sueldo se le cubre toda labor que no se suma al día y, en las labores por hora, todo lo que no pasa de su
 * jornada: ahí no hay precio que pedir.
 */
export function loCubreElSueldo(persona: PersonaDelDia, renglon: RenglonDeLaPersona): boolean {
  if (!conSueldo(persona)) return false;
  return renglon.forma === 'hora' ? renglon.horasExtraDeLaLabor === 0 : !renglon.seSumaAlDia;
}

export function precioQueFalta(persona: PersonaDelDia, renglon: RenglonDeLaPersona): PrecioQueFalta | null {
  if (loCubreElSueldo(persona, renglon)) return null;
  if (renglon.deLaForma.usaJornalDeLaPersona) return conJornal(persona) || conSueldo(persona) ? null : 'sin_jornal';
  return renglon.precio === null ? 'sin_precio' : null;
}

export const faltaLaCantidad = (persona: PersonaDelDia, renglon: RenglonDeLaPersona): boolean =>
  renglon.forma === 'destajo' && renglon.cantidad === null && !loCubreElSueldo(persona, renglon);

/** Si al renglón todavía no le puede nacer su novedad. */
export const esperaUnDato = (persona: PersonaDelDia, renglon: RenglonDeLaPersona): boolean =>
  precioQueFalta(persona, renglon) !== null || faltaLaCantidad(persona, renglon);

/** La parte del día trabajado que ninguna labor cubre. */
export const parteSinLabor = ({ partes }: PersonaPartida): number =>
  partes.trabajada - partes.partes.reduce((a, b) => a + b, 0);

/** Quien cobra solo por tarea y tiene parte del día sin labor: no hay con qué pagarle ese rato. */
export const quedaSinPagoPorFaltaDeLabor = (partida: PersonaPartida): boolean =>
  parteSinLabor(partida) > 0 && !conJornal(partida.persona) && !conSueldo(partida.persona);
