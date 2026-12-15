import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { mismoNumero } from '../trabajadores/edicion-de-condicion';
import type { DatosDeAplicacion, OcupanteDelPuesto, Puesto } from '../../servicios/puestos.api';

/** Lo que se decide en la ventana «Aplicar a condiciones vigentes». */
export interface EdicionDeAplicacion {
  abierta: boolean;
  vigenteDesde: string;
  llevarJornada: boolean;
  llevarActividad: boolean;
  /** Los ids de las condiciones elegidas. */
  elegidas: string[];
}

export const aplicacionCerrada = (): EdicionDeAplicacion => ({
  abierta: false,
  vigenteDesde: '',
  llevarJornada: false,
  llevarActividad: false,
  elegidas: [],
});

/** La ventana abierta: las condiciones que siguen igual al puesto vienen marcadas y las ajustadas no (el usuario decide). */
export function aplicacionAbierta(vigentes: OcupanteDelPuesto[]): EdicionDeAplicacion {
  return {
    ...aplicacionCerrada(),
    abierta: true,
    elegidas: vigentes.filter((vigente) => !vigente.condicion.ajustada).map((vigente) => vigente.condicion.id),
  };
}

/** ¿El salario de hoy de la persona es distinto del que pacta el puesto? */
export const cambiaElSalario = (
  vigente: OcupanteDelPuesto,
  puesto: Pick<Puesto, 'salarioBase' | 'unidadDelSalario'>,
): boolean =>
  puesto.salarioBase !== null &&
  (!mismoNumero(vigente.condicion.salarioBase, puesto.salarioBase) ||
    vigente.condicion.unidadDelSalario !== puesto.unidadDelSalario);

/** Lo que el puesto reemplaza en una condición ajustada; sin salario en el puesto (confidencial) se conserva el de la persona. */
export const queSePierde = (puesto: Pick<Puesto, 'salarioBase'>): string =>
  puesto.salarioBase === null
    ? 'el tipo de pago, la clase de trabajo y los conceptos del puesto'
    : 'el tipo de pago, la clase de trabajo, el salario y los conceptos del puesto';

/** Marca o desmarca una condición. */
export function alternarCondicion(edicion: EdicionDeAplicacion, condicionId: string): string[] {
  return edicion.elegidas.includes(condicionId)
    ? edicion.elegidas.filter((id) => id !== condicionId)
    : [...edicion.elegidas, condicionId];
}

/** Marca todas las condiciones o ninguna. */
export const elegirTodas = (vigentes: OcupanteDelPuesto[], todas: boolean): string[] =>
  todas ? vigentes.map((vigente) => vigente.condicion.id) : [];

/** Lo que lleva la aplicación: sin salario en el puesto, el de cada persona se queda. */
function loQueSeLleva(edicion: EdicionDeAplicacion, puesto: Pick<Puesto, 'salarioBase'>): string {
  const salario = puesto.salarioBase === null ? [] : ['el salario'];
  const extras = [edicion.llevarJornada ? 'la jornada' : '', edicion.llevarActividad ? 'la actividad' : ''];
  return [...salario, 'el tipo de pago', 'la clase de trabajo', 'los conceptos del puesto', ...extras]
    .filter(Boolean)
    .join(', ');
}

/** El aviso de las condiciones ajustadas elegidas, que pierden justo lo que el puesto reemplaza. */
function avisoDeAjustadas(
  edicion: EdicionDeAplicacion,
  vigentes: OcupanteDelPuesto[],
  puesto: Pick<Puesto, 'salarioBase'>,
): string {
  const ajustadas = vigentes.filter((v) => v.condicion.ajustada && edicion.elegidas.includes(v.condicion.id)).length;
  if (!ajustadas) return '';
  const cuales = ajustadas === 1 ? '1 de ellas estaba ajustada y' : `${ajustadas} de ellas estaban ajustadas y`;
  return ` ${cuales} perderá ${queSePierde(puesto)} que tenía ajustados.`;
}

/**
 * Lo que va a pasar, dicho antes de confirmar: cuántas condiciones, desde cuándo, qué se lleva y qué se conserva. Las
 * ajustadas elegidas pierden lo que el puesto reemplaza, y eso se dice.
 */
export function resumenDeAplicacion(
  edicion: EdicionDeAplicacion,
  vigentes: OcupanteDelPuesto[],
  puesto: Pick<Puesto, 'salarioBase'>,
): string {
  if (!edicion.elegidas.length) return 'Elija al menos una condición para aplicar el puesto.';
  const cuantas = edicion.elegidas.length === 1 ? '1 condición' : `${edicion.elegidas.length} condiciones`;
  const desde = edicion.vigenteDesde ? ` desde el ${formatearFecha(edicion.vigenteDesde)}` : '';
  const conserva = puesto.salarioBase === null ? ' Cada persona conserva su salario, porque el puesto no lo fija.' : '';
  const base = `Se cerrará la condición de hoy de ${cuantas} y se creará una nueva${desde} con ${loQueSeLleva(edicion, puesto)}.`;
  return `${base} Los conceptos propios de cada persona se conservan.${conserva}${avisoDeAjustadas(edicion, vigentes, puesto)}`;
}

/** Lo que se manda al servidor; la clave de idempotencia evita aplicar dos veces si se repite la petición. */
export const datosDeAplicacion = (edicion: EdicionDeAplicacion, claveDeIdempotencia: string): DatosDeAplicacion => ({
  vigenteDesde: edicion.vigenteDesde,
  condicionIds: edicion.elegidas,
  llevarJornada: edicion.llevarJornada,
  llevarActividad: edicion.llevarActividad,
  claveDeIdempotencia,
});

/** Las condiciones por nombre de la persona. */
export const ordenarVigentes = (vigentes: OcupanteDelPuesto[]): OcupanteDelPuesto[] =>
  [...vigentes].sort((a, b) => a.trabajadorNombre.localeCompare(b.trabajadorNombre, 'es'));
