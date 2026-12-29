import { MOTIVO_DEL_RECARGO } from '../dias-pendientes/edicion-de-atencion';
import type {
  ArregloDeDiasEnDescanso,
  FechaConRecargos,
  FechaEnDescanso,
  PersonaEnDescanso,
  ResultadoDelArreglo,
} from '../../servicios/revision.api';

export type AccionEnDescanso = ArregloDeDiasEnDescanso['accion'];

/** Lo que se escribe para resolver los días comunes de una fecha. */
export interface EdicionEnDescanso {
  elegidas: string[];
  horas: Record<string, string>;
  motivo: string;
  otroDia: string;
}

/** Todas las personas vienen marcadas, con sus horas y el motivo ya escrito. */
export function edicionDe({ personas }: FechaEnDescanso): EdicionEnDescanso {
  return {
    elegidas: personas.map(({ trabajadorId }) => trabajadorId),
    horas: Object.fromEntries(personas.map(({ trabajadorId, horas }) => [trabajadorId, horas])),
    motivo: MOTIVO_DEL_RECARGO,
    otroDia: '',
  };
}

/** A quiénes alcanza la acción: lo anotado en una jornada o en El día no se cambia desde la planilla. */
export function personasDe(
  { personas }: FechaEnDescanso,
  { elegidas }: Pick<EdicionEnDescanso, 'elegidas'>,
  accion: AccionEnDescanso,
): PersonaEnDescanso[] {
  return personas.filter(
    ({ trabajadorId, seCorrigeEn }) =>
      elegidas.includes(trabajadorId) && (accion === 'descanso_otro_dia' || seCorrigeEn === null),
  );
}

export function arregloDe(
  fecha: FechaEnDescanso,
  edicion: EdicionEnDescanso,
  accion: AccionEnDescanso,
): ArregloDeDiasEnDescanso {
  const conHoras = accion === 'pagar_con_recargo';
  return {
    accion,
    fecha: fecha.fecha,
    motivo: edicion.motivo.trim() || MOTIVO_DEL_RECARGO,
    personas: personasDe(fecha, edicion, accion).map(({ trabajadorId }) => ({
      trabajadorId,
      horas: conHoras ? edicion.horas[trabajadorId]?.trim() || null : null,
    })),
    ...(accion === 'descanso_otro_dia' && { otroDia: edicion.otroDia }),
  };
}

/** Quienes se pueden volver día común desde la planilla. */
export const seVuelvenComunes = ({ personas }: FechaConRecargos) =>
  personas.filter(({ seCorrigeEn }) => seCorrigeEn === null);

export const arregloDeDiaComun = (fecha: FechaConRecargos): ArregloDeDiasEnDescanso => ({
  accion: 'volver_dia_comun',
  fecha: fecha.fecha,
  motivo: 'La fecha ya no es de asueto ni de descanso.',
  personas: seVuelvenComunes(fecha).map(({ trabajadorId }) => ({ trabajadorId, horas: null })),
});

export const botonDeRecargo = (cuantas: number): string =>
  `Pagar con recargo a ${cuantas === 1 ? '1 persona' : `las ${cuantas}`}`;

/** De un destajo se dice además lo producido: se paga eso con 50 % más, en las horas de su jornada. */
export const etiquetaDeHoras = ({ nombre, producido }: PersonaEnDescanso): string =>
  producido ? `Horas de ${nombre} (se pagan sus ${producido})` : `Horas de ${nombre}`;

export const DONDE_SE_CORRIGE = {
  jornada: 'Se anotó en una jornada de cuadrilla: corríjalo allí.',
  dia: 'Se anotó en El día de la cuadrilla: corríjalo allí.',
} as const;

export const SE_PAGA_CUANDO_PASE = 'Ese día todavía no llega: el recargo se anota cuando pase.';

/** Lo que se dice al terminar; si alguien quedó como estaba, quién y por qué. */
export function avisoDelArreglo({ resueltas, sinResolver = [] }: ResultadoDelArreglo): {
  tipo: 'exito' | 'error';
  mensaje: string;
} {
  if (sinResolver.length === 0) return { tipo: 'exito', mensaje: 'Listo. Calcule de nuevo la planilla.' };
  const faltan = sinResolver.map(({ nombre, motivo }) => `${nombre}: ${motivo}`).join(' ');
  const hechas = resueltas === 1 ? 'Se resolvió 1 persona' : `Se resolvieron ${resueltas} personas`;
  return { tipo: 'error', mensaje: `${hechas}; calcule de nuevo la planilla. Falta: ${faltan}` };
}
