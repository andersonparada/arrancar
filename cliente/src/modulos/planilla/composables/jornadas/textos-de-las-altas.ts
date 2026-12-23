import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { PersonaFueraDeLaFecha } from '../../servicios/jornadas.api';

export const SIN_NADIE_HALLADO =
  'No se encontró a nadie con ese nombre o código. Si ya está registrada y no la ve, pida ayuda a quien administra los accesos.';

/** Por qué alguien ya registrado no se puede poner en la jornada. */
export const textoFueraDeLaFecha = (persona: PersonaFueraDeLaFecha): string =>
  persona.terminoEl
    ? `Su relación terminó el ${formatearFecha(persona.terminoEl)}: hay que reingresarla.`
    : `Trabaja aquí desde el ${persona.trabajaDesde ? formatearFecha(persona.trabajaDesde) : '—'}.`;

export const textoDeLasQueNoVe = (cuantas: number): string =>
  `y ${cuantas} persona(s) que usted no ve. El reparto lo debe cambiar quien las vea a todas.`;

/** Aviso, antes de guardar, de que alguien nuevo se parece a alguien ya registrado; no lo impide. */
export const textoDeDuplicados = (nombres: string[]): string =>
  nombres.length
    ? ` Ojo: ya hay alguien registrado que se parece a ${nombres.join(', ')}. Si es la misma persona, cancele y búsquela.`
    : '';
