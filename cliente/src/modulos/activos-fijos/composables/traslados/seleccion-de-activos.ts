import type { Activo } from '../../servicios/activos.api';
import type { ActivoPorTrasladar } from './edicion-de-traslado';

type ParaSeleccionar = Pick<Activo, 'id' | 'estado' | 'activoPadreId'>;

/** Renglones máximos de una boleta de traslado (el mismo tope del servidor). */
export const MAXIMO_POR_BOLETA = 200;

/** Un activo dado de baja no se mueve (igual que en su ficha) y un componente viaja con su activo principal. */
export const sePuedeSeleccionar = (activo: Pick<Activo, 'estado' | 'activoPadreId'>): boolean =>
  activo.estado !== 'dado_de_baja' && activo.activoPadreId === null;

/** Por qué una casilla está desactivada (`undefined` si se puede marcar). */
export const motivoDeNoSeleccion = (activo: Pick<Activo, 'estado' | 'activoPadreId'>): string | undefined => {
  if (activo.estado === 'dado_de_baja') return 'Un activo dado de baja no se traslada';
  return activo.activoPadreId === null ? undefined : 'Se traslada con su activo principal';
};

/** Una casilla sin marcar se bloquea al llegar al máximo, para que no quede marcada a la vista sin estar elegida. */
export const casillaBloqueada = (elegidos: string[], activo: ParaSeleccionar): boolean =>
  !sePuedeSeleccionar(activo) || (elegidos.length >= MAXIMO_POR_BOLETA && !elegidos.includes(activo.id));

/** Marca o desmarca un activo sin cambiar el orden de los demás; no pasa del máximo por boleta. */
export const alternarSeleccion = (elegidos: string[], id: string): string[] => {
  if (elegidos.includes(id)) return elegidos.filter((elegido) => elegido !== id);
  return elegidos.length >= MAXIMO_POR_BOLETA ? elegidos : [...elegidos, id];
};

/** Los ids de los activos de la lista que se pueden seleccionar (todos, sin tope). */
export const idsSeleccionables = (registros: ParaSeleccionar[]): string[] =>
  registros.filter(sePuedeSeleccionar).map((registro) => registro.id);

/** Todos los seleccionables están elegidos (y hay al menos uno). */
export function estanTodosElegidos(elegidos: string[], registros: ParaSeleccionar[]): boolean {
  const posibles = idsSeleccionables(registros).slice(0, MAXIMO_POR_BOLETA);
  return posibles.length > 0 && posibles.every((id) => elegidos.includes(id));
}

/** Elige los seleccionables de la lista (hasta el máximo por boleta) o, si ya estaban, no deja ninguno. */
export const alternarTodos = (elegidos: string[], registros: ParaSeleccionar[]): string[] =>
  estanTodosElegidos(elegidos, registros) ? [] : idsSeleccionables(registros).slice(0, MAXIMO_POR_BOLETA);

/** Tras recargar la lista (otro filtro, otro traslado), deja solo lo que sigue a la vista y se puede elegir. */
export const podarSeleccion = (elegidos: string[], registros: ParaSeleccionar[]): string[] => {
  const posibles = new Set(idsSeleccionables(registros));
  return elegidos.filter((id) => posibles.has(id));
};

/** Los activos elegidos, en el orden de la lista, como los pide la ventana de traslado. */
export const activosPorTrasladar = (elegidos: string[], registros: Activo[]): ActivoPorTrasladar[] =>
  registros
    .filter((registro) => elegidos.includes(registro.id))
    .map((registro) => ({
      id: registro.id,
      codigo: registro.codigo,
      descripcion: registro.descripcion,
      localidadId: registro.localidadId,
      departamentoId: registro.departamentoId,
      responsable: registro.responsable,
      enBodega: registro.enBodega,
      cantidad: registro.cantidad,
    }));

/** `1 activo seleccionado`, `3 activos seleccionados`. */
export const textoDeSeleccion = (cantidad: number): string =>
  `${cantidad} ${cantidad === 1 ? 'activo seleccionado' : 'activos seleccionados'}`;
