/** El lado curvo: los puntos que se graban al caminarlo y los cortes de señal. Sin Vue. */
import type { Posicion } from '../../servicios/dibujos.api';
import { PRECISION_MAXIMA_M, type Lectura } from './captura';
import { distanciaEntre } from './figura';

export interface Tramo {
  puntos: Posicion[];
  precisiones: number[];
}

/** El lado que se está caminando. Con un corte o mientras regresa, no graba. */
export interface Curva extends Tramo {
  estado: 'grabando' | 'cortada' | 'regresando';
}

export const curvaNueva = (): Curva => ({ puntos: [], precisiones: [], estado: 'grabando' });

/** Más tiempo sin lectura es un corte: nunca se une en silencio. */
export const SEGUNDOS_PARA_CORTE = 10;
/** Más juntos, los saltos del GPS hacen que la orilla se cruce consigo misma. */
export const SEPARACION_M = 5;

const a7 = (grados: number): number => Math.round(grados * 1e7) / 1e7;
export const posicionDe = ({ longitud, latitud }: Lectura): Posicion => [a7(longitud), a7(latitud)];

/** `segundos` es el tiempo desde la lectura anterior; `null` si se acaba de volver (pausa o recarga). */
export function leerEnCurva(curva: Curva, lectura: Lectura, segundos: number | null): Curva {
  if (curva.estado !== 'grabando' || lectura.precisionM > PRECISION_MAXIMA_M) return curva;
  if (segundos === null || segundos > SEGUNDOS_PARA_CORTE) return { ...curva, estado: 'cortada' };
  const posicion = posicionDe(lectura);
  const ultimo = curva.puntos.at(-1);
  if (ultimo && distanciaEntre(ultimo, posicion) < SEPARACION_M) return curva;
  return { ...curva, puntos: [...curva.puntos, posicion], precisiones: [...curva.precisiones, lectura.precisionM] };
}
