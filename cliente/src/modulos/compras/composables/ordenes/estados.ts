import type { FiltroDeEstado } from './usar-lista-de-ordenes';

/** Por lo que se puede filtrar la lista, en orden de nombre. */
export const OPCIONES_DE_ESTADO: { valor: FiltroDeEstado; texto: string }[] = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'anulada', texto: 'Anuladas' },
  { valor: 'borrador', texto: 'Borradores' },
  { valor: 'cerrada', texto: 'Cerradas' },
  { valor: 'vigente', texto: 'Enviadas' },
];
