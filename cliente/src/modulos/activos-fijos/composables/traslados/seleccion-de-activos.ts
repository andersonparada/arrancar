import type { Activo } from '../../servicios/activos.api';
import type { ActivoPorTrasladar } from './edicion-de-traslado';

type ParaSeleccionar = Pick<Activo, 'id' | 'estado'>;

/** Un activo dado de baja no se mueve (igual que en su ficha); el servidor decide el resto al trasladar. */
export const sePuedeSeleccionar = (activo: Pick<Activo, 'estado'>): boolean => activo.estado !== 'dado_de_baja';

/** Marca o desmarca un activo sin cambiar el orden de los demás. */
export const alternarSeleccion = (elegidos: string[], id: string): string[] =>
  elegidos.includes(id) ? elegidos.filter((elegido) => elegido !== id) : [...elegidos, id];

/** Los ids de los activos de la lista que se pueden seleccionar. */
export const idsSeleccionables = (registros: ParaSeleccionar[]): string[] =>
  registros.filter(sePuedeSeleccionar).map((registro) => registro.id);

/** Todos los seleccionables están elegidos (y hay al menos uno). */
export function estanTodosElegidos(elegidos: string[], registros: ParaSeleccionar[]): boolean {
  const posibles = idsSeleccionables(registros);
  return posibles.length > 0 && posibles.every((id) => elegidos.includes(id));
}

/** Elige todos los seleccionables de la lista o, si ya estaban todos, no deja ninguno. */
export const alternarTodos = (elegidos: string[], registros: ParaSeleccionar[]): string[] =>
  estanTodosElegidos(elegidos, registros) ? [] : idsSeleccionables(registros);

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
