import type { CausaDelDiaIncompleto } from '../../servicios/dias-de-cuadrilla.tipos';
import type { PersonaDelDiaEnEdicion } from './edicion-del-dia';

const VERDE = 'bg-campo-100 text-campo-900 dark:bg-campo-900/60 dark:text-campo-100';
const AMARILLO = 'bg-trigo-300/50 text-tierra-900 dark:bg-trigo-500/30 dark:text-white';
const GRIS = 'bg-tierra-100 text-tierra-800 dark:bg-tierra-700 dark:text-tierra-100';

const CAUSAS = { acordado: 'así se acordó', lluvia: 'llovió', empresa: 'por la empresa' } as const;

const FALTAS = { falto: 'Faltó', permiso: 'Pidió permiso' } as const;

function textoDePresente({ medioDia, horasExtra }: PersonaDelDiaEnEdicion, causa: CausaDelDiaIncompleto | null) {
  const extra = horasExtra.trim() ? ` + ${horasExtra.trim()} h` : '';
  const porque = causa ? ` · ${CAUSAS[causa]}` : '';
  return `${medioDia ? 'Medio día' : 'Vino'}${extra}${porque}`;
}

/** La etiqueta a la derecha del nombre; nunca depende solo del color. `causa`: solo si le faltó parte del día. */
export function estadoDe(
  persona: PersonaDelDiaEnEdicion,
  causa: CausaDelDiaIncompleto | null = null,
): { texto: string; clase: string } {
  const { situacion, medioDia } = persona;
  if (situacion === null) return { texto: 'Sin marcar', clase: GRIS };
  if (situacion !== 'presente') return { texto: FALTAS[situacion], clase: AMARILLO };
  return { texto: textoDePresente(persona, causa), clase: medioDia || causa ? AMARILLO : VERDE };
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
