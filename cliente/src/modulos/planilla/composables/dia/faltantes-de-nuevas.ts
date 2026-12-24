import type { PersonaEnEdicion } from '../trabajadores/edicion-de-alta-rapida';
import { nombreDe, type DiaEnEdicion, type PersonaDelDiaEnEdicion } from './edicion-del-dia';

const DATOS: [string, (p: PersonaEnEdicion) => boolean][] = [
  ['el nombre', (p) => !p.nombres.trim()],
  ['el apellido', (p) => !p.apellidos.trim()],
  ['el sexo', (p) => !p.sexo],
  ['el departamento de vecindad', (p) => !p.departamentoCodigo],
  ['el municipio de vecindad', (p) => !p.municipioCodigo],
  ['la fecha de nacimiento o declarar que es mayor de edad', (p) => !p.fechaDeNacimiento && !p.declaraMayoriaDeEdad],
];

const enLista = (partes: string[]) =>
  partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;

function deLaPersona(persona: PersonaDelDiaEnEdicion, fecha: string | undefined): string[] {
  const faltan = DATOS.filter(([, falta]) => falta(persona.nueva!)).map(([nombre]) => nombre);
  const antes = Boolean(fecha && persona.primerDia && persona.primerDia < fecha);
  if (antes && !persona.motivoDelPrimerDia.trim()) faltan.push('por qué empezó antes de este día');
  return faltan;
}

/** «Carlos: falta el sexo», de la primera persona nueva a la que le falte algo; nulo si no falta nada. */
export function loQueFaltaDeLasNuevas(dia: DiaEnEdicion, fecha?: string): string | null {
  for (const persona of dia.personas.filter((p) => p.nueva)) {
    const faltan = deLaPersona(persona, fecha);
    if (faltan.length) return `${nombreDe(persona)}: ${faltan.length > 1 ? 'faltan' : 'falta'} ${enLista(faltan)}.`;
  }
  return null;
}
