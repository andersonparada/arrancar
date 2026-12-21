/** Lo que dice el estado vacío de una lista y el texto de su botón «Crear el primero». */
export interface VacioDeLista {
  titulo: string;
  descripcion: string;
  /** Texto del botón; vacío si la pantalla no ofrece crear. */
  accion: string;
}

/** Lo que recibe `EstadoVacio`: el botón solo si el usuario puede crear; si no, a quién pedirlo. */
export interface PropsDeVacio {
  titulo: string;
  descripcion: string;
  accion?: string;
  pedirA?: 'cuenta';
}

/**
 * Convierte el texto de un vacío en las propiedades de `EstadoVacio`. Con permiso para crear lleva el botón; sin él,
 * la frase de a quién pedirlo. Con `sinAlcance` (el usuario no ve todos los registros) la descripción avisa que
 * puede haber registros sin asignar.
 */
export function propsDeVacio(vacio: VacioDeLista, puedeCrear: boolean, sinAlcance = false): PropsDeVacio {
  const descripcion = sinAlcance ? `${vacio.descripcion} ${AVISO_DE_ALCANCE}` : vacio.descripcion;
  if (puedeCrear && vacio.accion) return { titulo: vacio.titulo, descripcion, accion: vacio.accion };
  return { titulo: vacio.titulo, descripcion, pedirA: 'cuenta' };
}

/** Lo que se agrega cuando una lista se ve vacía por falta de registros asignados. */
export const AVISO_DE_ALCANCE =
  'Puede que existan registros que no le han asignado. Pida a quien administra la cuenta que se los asigne.';
