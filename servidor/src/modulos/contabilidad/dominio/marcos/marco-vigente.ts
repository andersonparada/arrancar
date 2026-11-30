import {
  edicionPorOmision,
  PRIMER_EJERCICIO_CON_LA_EDICION_2025,
  type EdicionNiif,
  type Marco,
  type MarcoDelEjercicio,
} from './marco.js';

/** Una fila de la tabla de marcos: el marco rige desde ese ejercicio hasta la fila siguiente. */
export interface MarcoDesde extends MarcoDelEjercicio {
  desdeEjercicio: number;
}

/**
 * El marco que rige en un ejercicio: el de la fila más reciente que no pasa de él; sin fila, el de la instalación
 * (`contabilidad.marco_por_omision`) con la edición que corresponde al ejercicio. La edición se calcula: una fila
 * con la edición 2015 no rige desde el ejercicio 2027, en que solo vale la 2025 (la edición no se copia de la fila).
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
  if (vigente) {
    const obligatoria2025 = vigente.marco === 'niif_pymes' && ejercicio >= PRIMER_EJERCICIO_CON_LA_EDICION_2025;
    return { marco: vigente.marco, edicion: obligatoria2025 ? '2025' : vigente.edicion };
  }
  const edicion: EdicionNiif | null = porOmision === 'niif_pymes' ? edicionPorOmision(ejercicio) : null;
  return { marco: porOmision, edicion };
}
