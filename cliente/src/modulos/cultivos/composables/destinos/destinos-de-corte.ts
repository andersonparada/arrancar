import type { Destino } from '../../servicios/destinos.api';

/** Los de la semilla que nacen inactivos sin Ganadería y que también vende quien no tiene ganado. */
const DE_SILO_O_FORRAJE = ['silo', 'forraje verde'];

/** Si conviene recordar cómo activar el silo o el forraje: solo cuando alguno de esos dos está inactivo. */
export const hayDestinoDeSiloOForrajeInactivo = (destinos: readonly Destino[]): boolean =>
  destinos.some(({ nombre, activo }) => !activo && DE_SILO_O_FORRAJE.includes(nombre.trim().toLowerCase()));
