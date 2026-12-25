import { diaCorto } from './textos-del-dia';
import type { PersonaDelDiaEnEdicion } from './tipos-del-dia';

type Persona = Pick<PersonaDelDiaEnEdicion, 'descanso' | 'asueto'>;

const NO_QUEDA_FALTA = 'Marque solo a quienes vinieron a trabajar. A quien no marque no le queda falta.';

const enMayuscula = (texto: string) => `${texto.charAt(0).toUpperCase()}${texto.slice(1)}`;

/**
 * La franja de arriba de «¿Quién vino?», solo si la fecha es lo mismo para toda la lista. Con la lista repartida (le toca
 * descanso a unos sí y a otros no), se dice en la fila de cada quien (`notaDeDescanso`).
 */
export function franjaDelDia(personas: readonly Persona[], fecha: string): string | null {
  const [primera] = personas;
  if (!primera) return null;
  const cuando = enMayuscula(diaCorto(fecha));
  if (personas.every((p) => p.descanso === 'mas_de_medio_dia')) {
    return `${cuando}: asueto desde el mediodía. Si salieron a las 12, toque «Medio día para todos». Deje el día entero solo a quien siguió por la tarde.`;
  }
  if (!personas.every((p) => p.descanso === 'si')) return null;
  if (personas.every((p) => p.asueto)) return `${cuando}: asueto (${primera.asueto}). ${NO_QUEDA_FALTA}`;
  return personas.some((p) => p.asueto) ? null : `${cuando}: día libre. ${NO_QUEDA_FALTA}`;
}

/** Lo que se dice junto a una persona cuando no vale para toda la lista. */
export function notaDeDescanso({ descanso, asueto }: Persona): string | null {
  // Sin nombre de asueto es descanso o uno que no es de todos: se dice igual, para no revelar el porqué.
  if (descanso === 'si') return asueto ? `Hoy es su asueto (${asueto})` : 'Hoy es su día libre';
  return descanso === 'mas_de_medio_dia' ? 'Hoy es su asueto desde el mediodía' : null;
}
