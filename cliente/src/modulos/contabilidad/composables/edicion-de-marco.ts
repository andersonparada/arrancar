import type { EdicionNiif, MarcoContable } from '../servicios/estados.api';
import type { MarcoDelEjercicio, SolicitudDeMarco } from '../servicios/marcos.api';

/** Lo que se elige en el panel: desde qué ejercicio, con qué marco y, con NIIF Pymes, la edición (`null` = la del ejercicio). */
export interface FormularioDeMarco {
  ejercicio: number;
  marco: MarcoContable;
  edicion: EdicionNiif | null;
}

/** En orden alfabético, como todos los selectores. */
export const MARCOS_A_ELEGIR: { valor: MarcoContable; texto: string }[] = [
  { valor: 'base_fiscal', texto: 'Base fiscal' },
  { valor: 'niif_pymes', texto: 'NIIF para las Pymes' },
];

export const EDICIONES_A_ELEGIR: { valor: EdicionNiif | null; texto: string }[] = [
  { valor: null, texto: 'La que corresponde al ejercicio (recomendada)' },
  { valor: '2015', texto: 'Edición 2015' },
  { valor: '2025', texto: 'Edición 2025' },
];

/** El nombre corto de un marco, para resúmenes y listas. */
export function nombreDelMarco(marco: MarcoContable, edicion: EdicionNiif | null): string {
  if (marco === 'base_fiscal') return 'Base fiscal';
  return edicion ? `NIIF para las Pymes, edición ${edicion}` : 'NIIF para las Pymes';
}

/** El formulario al abrir: el ejercicio sugerido y el marco que rige por omisión en la instalación. */
export function formularioDeMarcoInicial(ejercicio: number, porOmision: MarcoContable): FormularioDeMarco {
  return { ejercicio, marco: porOmision, edicion: null };
}

/** Lo que se manda al servidor: la edición solo viaja con NIIF Pymes. */
export function solicitudDeMarco(formulario: FormularioDeMarco): SolicitudDeMarco {
  if (formulario.marco === 'base_fiscal' || !formulario.edicion) return { marco: formulario.marco };
  return { marco: formulario.marco, edicion: formulario.edicion };
}

/** Cada marco con lo que dura: «Desde 2026» o «2026 a 2028» según la fila que sigue. */
export function vigenciasDeMarcos(marcos: MarcoDelEjercicio[]): Array<MarcoDelEjercicio & { vigencia: string }> {
  const ordenados = [...marcos].sort((a, b) => a.desdeEjercicio - b.desdeEjercicio);
  return ordenados.map((fila, indice) => {
    const siguiente = ordenados[indice + 1];
    const vigencia = siguiente
      ? `${fila.desdeEjercicio} a ${siguiente.desdeEjercicio - 1}`
      : `Desde ${fila.desdeEjercicio}`;
    return { ...fila, vigencia };
  });
}

/** El resumen que se confirma antes de guardar. */
export function resumenDelCambioDeMarco(formulario: FormularioDeMarco): string {
  const marco = nombreDelMarco(formulario.marco, formulario.marco === 'niif_pymes' ? formulario.edicion : null);
  return `Los estados financieros del ejercicio ${formulario.ejercicio} en adelante se prepararán con ${marco}, hasta que otro marco rija desde un ejercicio posterior. Solo se puede mientras no haya partidas contabilizadas desde ese ejercicio.`;
}

/** El ejercicio es un año de cuatro cifras que el servidor aceptaría (2000 a 2200). */
export const esEjercicioValido = (ejercicio: number): boolean =>
  Number.isInteger(ejercicio) && ejercicio >= 2000 && ejercicio <= 2200;
