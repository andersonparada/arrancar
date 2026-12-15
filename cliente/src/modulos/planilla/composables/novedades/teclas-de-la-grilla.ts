import type { Pincel } from './edicion-de-novedades';

export interface Posicion {
  fila: number;
  columna: number;
}

/** Hacia dónde se mueve el foco con cada tecla de navegación. */
const MOVIMIENTOS: Record<string, Posicion> = {
  ArrowUp: { fila: -1, columna: 0 },
  ArrowDown: { fila: 1, columna: 0 },
  ArrowLeft: { fila: 0, columna: -1 },
  ArrowRight: { fila: 0, columna: 1 },
};

const limitar = (valor: number, maximo: number): number => Math.min(Math.max(valor, 0), maximo);

/** La celda a la que pasa el foco con una tecla; sin movimiento (o fuera de la grilla) se queda donde está. */
export function celdaSiguiente(desde: Posicion, tecla: string, tamano: { filas: number; columnas: number }): Posicion {
  const salto = MOVIMIENTOS[tecla];
  if (tecla === 'Home') return { fila: desde.fila, columna: 0 };
  if (tecla === 'End') return { fila: desde.fila, columna: tamano.columnas - 1 };
  if (!salto) return desde;
  return {
    fila: limitar(desde.fila + salto.fila, tamano.filas - 1),
    columna: limitar(desde.columna + salto.columna, tamano.columnas - 1),
  };
}

const PINCELES_POR_TECLA: Record<string, Pincel> = {
  '1': 'dia',
  '2': 'medio',
  f: 'ausencia',
  F: 'ausencia',
  Delete: 'borrar',
  Backspace: 'borrar',
};

/** El pincel que una tecla aplica de inmediato a la celda con el foco, o `null` si no es una de esas teclas. */
export const pincelDeLaTecla = (tecla: string): Pincel | null => PINCELES_POR_TECLA[tecla] ?? null;
