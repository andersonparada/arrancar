import { esSabado } from './causas-del-dia';
import { comoNumero } from './numeros-del-dia';
import type { DiaEnEdicion, PersonaDelDiaEnEdicion } from './tipos-del-dia';
import type { HorarioDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

/**
 * El día corto en la pantalla: para quien tiene una jornada más larga, «sus horas» de ese día son las del horario, así
 * toda la cuenta (se fue antes, partes, horas de más) se hace sobre ellas. No se aplica en su descanso o asueto. Es la
 * misma regla del servidor, que es quien decide.
 */
export function ajustarJornada(persona: PersonaDelDiaEnEdicion, horas: string | null | undefined): void {
  const cortas = comoNumero(horas ?? '');
  if (cortas === null && persona.jornadaPropia === undefined) return;
  const propia = persona.jornadaPropia ?? persona.horasDeJornada;
  const aplica = cortas !== null && propia > cortas && !persona.descanso;
  persona.jornadaPropia = propia;
  persona.horasDeJornada = aplica ? cortas : propia;
}

export function aplicarHorario(dia: DiaEnEdicion, horas: string | null | undefined): DiaEnEdicion {
  if (horas) dia.horasCortas = horas;
  else delete dia.horasCortas;
  for (const persona of dia.personas) ajustarJornada(persona, horas);
  return dia;
}

/** A esta persona hoy se le miden las horas del día corto. */
export const esCorta = ({ horasDeJornada, jornadaPropia }: PersonaDelDiaEnEdicion): boolean =>
  horasDeJornada < (jornadaPropia ?? horasDeJornada);

/** «Así es nuestro sábado» o «usar el horario»: se rehace para todos, y nadie queda de «medio día». */
export function usarHorario(dia: DiaEnEdicion, horas: string): void {
  aplicarHorario(dia, horas);
  if (dia.causaComun === 'horario_normal') dia.causaComun = null;
  for (const persona of dia.personas) {
    if (persona.candado !== null) continue;
    persona.medioDia = false;
    if (persona.causa === 'horario_normal') persona.causa = null;
  }
}

/** El horario que rige y el del día no coinciden: se ofrece usar el que rige, nunca solo. */
export const horarioPorUsar = (dia: DiaEnEdicion, horario: HorarioDeLaPantalla | undefined): string | null =>
  horario?.modo === 'corto' && comoNumero(dia.horasCortas ?? '') !== comoNumero(horario.horas ?? '')
    ? horario.horas
    : null;

/** ¿Se ofrece «Así es nuestro sábado»? Solo sin horario fijado, a quien puede decirlo; o si el día ya lo decía. */
export function ofreceElSabado(dia: DiaEnEdicion, fecha: string, horario: HorarioDeLaPantalla | undefined): boolean {
  if (dia.causaComun === 'horario_normal' || dia.personas.some((p) => p.causa === 'horario_normal')) return true;
  if (!esSabado(fecha) || dia.horasCortas) return false;
  return !horario || (horario.modo === 'se_pregunta' && horario.puedeResponder);
}

export const AVISE_A_LA_OFICINA =
  'Si así es su horario, avise a la oficina. Mientras tanto, marque «Faltó material o lo mandó la empresa».';

/** Sin horario fijado y sin poder decirlo, se le indica qué hacer. */
export const debeAvisarALaOficina = (
  dia: DiaEnEdicion,
  fecha: string,
  horario: HorarioDeLaPantalla | undefined,
): boolean => !dia.horasCortas && esSabado(fecha) && horario?.modo === 'se_pregunta' && !horario.puedeResponder;

export const horasEnTexto = (horas: string): string => `${Number(horas)} horas`;
