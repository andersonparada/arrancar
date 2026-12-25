/**
 * Por qué no hay ninguna bodega para elegir y cómo se corrige. Quien no ve todas puede no tener asignada la suya: el
 * remedio no es crear otra.
 */
export const avisoSinBodegas = (veTodas: boolean): string =>
  veTodas
    ? 'Todavía no hay ninguna bodega activa: cree una antes de seguir.'
    : 'No tiene ninguna bodega asignada: pida a quien administra los usuarios que le asigne la suya.';
