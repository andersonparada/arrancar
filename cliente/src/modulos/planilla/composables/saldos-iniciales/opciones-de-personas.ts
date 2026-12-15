import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { TrabajadorParaSaldo } from '../../servicios/trabajadores-para-saldos.api';

/**
 * Las personas que se pueden elegir al cargar un saldo, por nombre. Se dejan fuera las que ya tienen saldo cargado
 * (cargarlas otra vez se rechaza); al corregir, la persona elegida se conserva.
 */
export function opcionesDePersonas(
  personas: TrabajadorParaSaldo[],
  conSaldo: ReadonlySet<string>,
  elegida: string | null,
): OpcionDeRegistro[] {
  const disponibles = personas
    .filter((persona) => persona.id === elegida || !conSaldo.has(persona.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((persona) => ({ valor: persona.id, texto: `${persona.nombre} (${persona.codigo})` }));
  return [{ valor: null, texto: 'Elija una persona' }, ...disponibles];
}
