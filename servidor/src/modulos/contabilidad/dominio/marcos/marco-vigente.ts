import { edicionPorOmision, type EdicionNiif, type Marco, type MarcoDelEjercicio } from './marco.js';

/** Una fila de la tabla de marcos: el marco rige desde ese ejercicio hasta la fila siguiente. */
export interface MarcoDesde extends MarcoDelEjercicio {
  desdeEjercicio: number;
}

/**
 * El marco que rige en un ejercicio: el de la fila más reciente que no pasa de él; sin fila, el de la instalación
 * (`contabilidad.marco_por_omision`) con la edición que corresponde al ejercicio.
 */
export function marcoVigente(datos: {
  filas: readonly MarcoDesde[];
  ejercicio: number;
  porOmision: Marco;
}): MarcoDelEjercicio {
  const { filas, ejercicio, porOmision } = datos;
  const vigente = filas
    .filter((fila) => fila.desdeEjercicio <= ejercicio)
    .reduce<MarcoDesde | null>((a, b) => (a && a.desdeEjercicio > b.desdeEjercicio ? a : b), null);
  if (vigente) return { marco: vigente.marco, edicion: vigente.edicion };
  const edicion: EdicionNiif | null = porOmision === 'niif_pymes' ? edicionPorOmision(ejercicio) : null;
  return { marco: porOmision, edicion };
}
