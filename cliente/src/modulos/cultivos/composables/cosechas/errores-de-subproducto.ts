import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/** Códigos con que el servidor rechaza un subproducto de un ciclo ya cerrado, fuera de lo que `rechazar` ya guía. */
const CODIGOS_DE_SUBPRODUCTO_TRAS_CIERRE: readonly string[] = [
  'subproducto_fuera_de_ventana',
  'subproducto_importante_tras_cierre',
  'cosecha_anterior_al_cierre',
  'otros_ingresos_sin_enlace',
];

/**
 * El texto que el servidor manda cuando rechaza un subproducto tras el cierre (fuera de la ventana de días, demasiado
 * importante para costo cero, anterior al cierre o sin el enlace contable de otros ingresos); `null` si el error es otro. Se
 * muestra tal cual: lleva la fecha límite, el umbral y el camino a seguir.
 */
export function mensajeDeSubproductoTrasCierre(error: unknown): string | null {
  return error instanceof ErrorApi && CODIGOS_DE_SUBPRODUCTO_TRAS_CIERRE.includes(error.codigo) ? error.message : null;
}
