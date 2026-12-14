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
  !mismoNumero(vigente.condicion.salarioBase, puesto.salarioBase) ||
  vigente.condicion.unidadDelSalario !== puesto.unidadDelSalario;

/** Marca o desmarca una condición. */
export function alternarCondicion(edicion: EdicionDeAplicacion, condicionId: string): string[] {
  return edicion.elegidas.includes(condicionId)
    ? edicion.elegidas.filter((id) => id !== condicionId)
    : [...edicion.elegidas, condicionId];
}

/** Marca todas las condiciones o ninguna. */
export const elegirTodas = (vigentes: OcupanteDelPuesto[], todas: boolean): string[] =>
  todas ? vigentes.map((vigente) => vigente.condicion.id) : [];

/**
 * Lo que va a pasar, dicho antes de confirmar: cuántas condiciones, desde cuándo, qué se lleva y qué se conserva. Las
 * ajustadas elegidas pierden sus ajustes de salario, y eso se dice.
 */
export function resumenDeAplicacion(edicion: EdicionDeAplicacion, vigentes: OcupanteDelPuesto[]): string {
  if (!edicion.elegidas.length) return 'Elija al menos una condición para aplicar el puesto.';
  const cuantas = edicion.elegidas.length === 1 ? '1 condición' : `${edicion.elegidas.length} condiciones`;
  const desde = edicion.vigenteDesde ? ` desde el ${formatearFecha(edicion.vigenteDesde)}` : '';
  const extras = [edicion.llevarJornada ? 'la jornada' : null, edicion.llevarActividad ? 'la actividad' : null].filter(
    (extra) => extra !== null,
  );
  const llevar = ['el salario', 'el tipo de pago', 'los conceptos del puesto', ...extras].join(', ');
  const ajustadas = vigentes.filter((v) => v.condicion.ajustada && edicion.elegidas.includes(v.condicion.id)).length;
  const aviso = ajustadas
    ? ` ${ajustadas === 1 ? '1 de ellas estaba ajustada y' : `${ajustadas} de ellas estaban ajustadas y`} perderá esos ajustes.`
    : '';
  return `Se cerrará la condición de hoy de ${cuantas} y se creará una nueva${desde} con ${llevar}. Los conceptos propios de cada persona se conservan.${aviso}`;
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
