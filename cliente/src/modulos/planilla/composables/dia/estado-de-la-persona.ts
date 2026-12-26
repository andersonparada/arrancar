import type { CausaDelDiaIncompleto } from '../../servicios/dias-de-cuadrilla.tipos';
import type { PersonaDelDiaEnEdicion } from './edicion-del-dia';

const VERDE = 'bg-campo-100 text-campo-900 dark:bg-campo-900/60 dark:text-campo-100';
const AMARILLO = 'bg-trigo-300/50 text-tierra-900 dark:bg-trigo-500/30 dark:text-white';
const GRIS = 'bg-tierra-100 text-tierra-800 dark:bg-tierra-700 dark:text-tierra-100';

const CAUSAS = {
  acordado: 'se fue antes',
  lluvia: 'llovió',
  empresa: 'por la empresa',
  horario_normal: 'así es el sábado',
  falta: 'falta el motivo',
} as const;

/** `falta`: le faltó parte del día y todavía no se ha dicho por qué. */
export type CausaEnLaFila = CausaDelDiaIncompleto | 'falta' | null;

const NO_VINO = { falto: 'Faltó', permiso: 'Pidió permiso', no_le_tocaba: 'No le tocaba' } as const;

const comoVino = ({ medioDia, unasHoras }: PersonaDelDiaEnEdicion): string => {
  if (unasHoras !== null) return unasHoras.trim() ? `Vino ${unasHoras.trim()} h` : 'Unas horas';
  return medioDia ? 'Medio día' : 'Vino';
};

function textoDePresente(persona: PersonaDelDiaEnEdicion, causa: CausaEnLaFila) {
  const { horasExtra } = persona;
  const extra = horasExtra.trim() ? ` + ${horasExtra.trim()} h` : '';
  // En su día libre no se pregunta por qué no fue entero: no hay nada que decir.
  const callada = !causa || (persona.descanso === 'si' && causa === 'acordado');
  const porque = callada ? '' : ` · ${CAUSAS[causa]}`;
  return `${comoVino(persona)}${extra}${porque}`;
}

/** La etiqueta a la derecha del nombre; nunca depende solo del color. `causa`: solo si le faltó parte del día. */
export function estadoDe(
  persona: PersonaDelDiaEnEdicion,
  causa: CausaEnLaFila = null,
): { texto: string; clase: string } {
  const { situacion, medioDia, unasHoras } = persona;
  if (situacion === null) return { texto: 'Sin marcar', clase: GRIS };
  if (situacion !== 'presente') {
    return { texto: NO_VINO[situacion], clase: situacion === 'no_le_tocaba' ? GRIS : AMARILLO };
  }
  const incompleto = medioDia || unasHoras !== null || causa;
  return { texto: textoDePresente(persona, causa), clase: incompleto ? AMARILLO : VERDE };
}

/** La línea pequeña bajo el nombre: código y lo que conviene saber antes de marcar. */
export function notaDe(persona: PersonaDelDiaEnEdicion): string {
  const notas = [persona.nueva ? 'Se dará de alta al guardar' : persona.codigo];
  if (persona.yaAnotado >= 1) notas.push('ya tiene el día anotado');
  else if (persona.yaAnotado > 0) notas.push('ya tiene parte del día anotada');
  if (persona.esNuevoEnLaFinca && persona.situacion === null) notas.push('Nuevo en la finca: ¿vino con usted?');
  if (persona.conAusencia) notas.push('tiene una ausencia anotada ese día');
  return notas.join(' · ');
}
