import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { PersonaDelReparto } from '../../servicios/jornadas.api';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import type { ParteEnEdicion } from './edicion-de-reparto';

/** Quien cobra mixto elige; y quien ya tenía algo elegido lo conserva aunque no se sepa cómo cobra. */
export const pideFormaDePago = (parte: ParteEnEdicion): boolean =>
  parte.unidades.trim() !== '' &&
  (parte.tipoDePago === 'mixto' || (parte.tipoDePago === null && Boolean(parte.elegida)));

const unidadesDeControl = (parte: ParteEnEdicion): boolean => parte.unidades.trim() !== '' && !parte.cobraLasUnidades;

/** Lo que conviene saber de cada persona antes de guardar; nada de esto impide nada en el cliente. */
export function notasDeLaParte(parte: ParteEnEdicion, hayUnidades: boolean): string[] {
  const control = unidadesDeControl(parte);
  const notas: [boolean, string][] = [
    [hayUnidades && parte.tipoDePago === 'destajo' && !parte.unidades.trim(), 'Cobra por tarea: anótele unidades.'],
    [parte.tipoDePago === 'sueldo' && !control, 'Tiene sueldo: ya se le pagan sus días.'],
    [parte.tipoDePago === 'sueldo' && control, 'Tiene sueldo: las unidades quedan de control, no se pagan aparte.'],
    [
      parte.tipoDePago === 'jornal' && control,
      'Su condición no paga el concepto de la cuadrilla: las unidades quedan de control y se le paga el día.',
    ],
    [parte.conAusencia, 'Tiene una ausencia anotada ese día: revísela.'],
  ];
  return notas.filter(([aplica]) => aplica).map(([, texto]) => texto);
}

export const nombreDeLaParte = (parte: ParteEnEdicion): string =>
  parte.nueva ? `${parte.nueva.nombres} ${parte.nueva.apellidos}`.trim() || 'Persona nueva' : parte.nombre;

/** Las tareas o los días que se van a anotar y no se van a pagar, con los nombres de quienes. */
export function avisosAntesDeGuardar(partes: ParteEnEdicion[]): string[] {
  const nombres = (tipo: 'jornal' | 'sueldo') =>
    partes.filter((p) => p.tipoDePago === tipo && unidadesDeControl(p)).map(nombreDeLaParte);
  const soloTareas = partes.filter((p) => pideFormaDePago(p) && p.sePagaPor === 'tarea').map(nombreDeLaParte);
  const posibles: [string[], string][] = [
    [soloTareas, 'A estas personas se les pagan solo sus tareas; el día queda anotado, pero no se paga'],
    [nombres('jornal'), 'A estas personas se les paga el día; sus tareas quedan anotadas, pero no se pagan'],
    [nombres('sueldo'), 'Las tareas de estas personas quedan anotadas y no se pagan aparte: su sueldo ya las paga'],
  ];
  return posibles.filter(([quienes]) => quienes.length).map(([quienes, texto]) => `${texto}: ${quienes.join(', ')}.`);
}

const primerDiaDe = (parte: ParteEnEdicion) =>
  parte.nueva && parte.primerDia
    ? { primerDia: parte.primerDia, motivoDelPrimerDia: textoONulo(parte.motivoDelPrimerDia ?? '') }
    : {};

export function asistentesAEnviar(partes: ParteEnEdicion[]): PersonaDelReparto[] {
  return partes.map((parte) => ({
    ...(parte.nueva ? { personaNueva: personaAEnviar(parte.nueva) } : { trabajadorId: parte.trabajadorId! }),
    jornales: parte.jornales,
    unidades: textoONulo(parte.unidades),
    ...(pideFormaDePago(parte) ? { sePagaPor: parte.sePagaPor } : {}),
    ...primerDiaDe(parte),
  }));
}

/**
 * Los errores del servidor de una persona (`asistentes.N.campo`, con N según el orden en que se mandó), por campo; la
 * clave vacía es la persona entera.
 */
export function erroresDeLaParte(errores: Record<string, string>, posicion: number): Record<string, string> {
  if (posicion < 0) return {};
  const prefijo = `asistentes.${posicion}`;
  const suyos = Object.entries(errores).filter(([campo]) => campo === prefijo || campo.startsWith(`${prefijo}.`));
  return Object.fromEntries(suyos.map(([campo, mensaje]) => [campo.slice(prefijo.length + 1), mensaje]));
}

/** Lo que no cae en un campo de la tarjeta se dice arriba de los de la persona. */
export const errorDeLaPersonaEntera = (errores: Record<string, string>): string | undefined =>
  errores[''] ?? errores.trabajadorId ?? errores.personaNueva;

/**
 * Los errores del servidor de las personas nuevas, puestos como los de su tarjeta (`personas.N.campo`, con N entre las
 * nuevas). El servidor los manda así o como `asistentes.N.personaNueva.campo`, con N según el orden en que se mandó.
 */
export function erroresDeLasNuevas(
  errores: Record<string, string>,
  partes: ParteEnEdicion[],
  enviadas: string[] = partes.map((p) => p.clave),
): Record<string, string> {
  const nuevas = partes.flatMap((p) => (p.nueva ? [p.clave] : []));
  const traducidos = Object.entries(errores).map(([campo, mensaje]) => {
    const hallado = /^asistentes\.(\d+)\.personaNueva\.(.+)$/.exec(campo);
    const posicion = hallado ? nuevas.indexOf(enviadas[Number(hallado[1])] ?? '') : -1;
    return [posicion < 0 ? campo : `personas.${posicion}.${hallado![2]}`, mensaje];
  });
  return Object.fromEntries(traducidos);
}
