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
/** `null`: no hay con qué comparar (se acaba de volver de una pausa o recarga). */
export const esCorte = (segundos: number | null): boolean => segundos === null || segundos > SEGUNDOS_PARA_CORTE;
/** Más juntos, los saltos del GPS hacen que la orilla se cruce consigo misma. */
export const SEPARACION_M = 5;

const a7 = (grados: number): number => Math.round(grados * 1e7) / 1e7;
export const posicionDe = ({ longitud, latitud }: Lectura): Posicion => [a7(longitud), a7(latitud)];

/** Más cerca de una esquina, los saltos del GPS hacen que la orilla se cruce con el lado vecino. */
const pegadoA = (punto: Posicion, esquina: Posicion): boolean => distanciaEntre(esquina, punto) < SEPARACION_M;

/** La orilla sin los puntos del final que quedaron pegados a la esquina donde termina. */
export function hastaLaEsquina({ puntos, precisiones }: Tramo, llegada: Posicion): Tramo {
  let cuantos = puntos.length;
  while (cuantos > 0 && pegadoA(puntos[cuantos - 1] as Posicion, llegada)) cuantos -= 1;
  return { puntos: puntos.slice(0, cuantos), precisiones: precisiones.slice(0, cuantos) };
}

export interface PasoDeLectura {
  /** Desde la lectura utilizable anterior; `null` si se acaba de volver (pausa o recarga). */
  segundos: number | null;
  /** La esquina de donde sale el lado. */
  salida?: Posicion | undefined;
}

export function leerEnCurva(curva: Curva, lectura: Lectura, { segundos, salida }: PasoDeLectura): Curva {
  if (curva.estado !== 'grabando' || lectura.precisionM > PRECISION_MAXIMA_M) return curva;
  if (esCorte(segundos)) return { ...curva, estado: 'cortada' };
  const posicion = posicionDe(lectura);
  const vecinos = [salida, curva.puntos.at(-1)];
  if (vecinos.some((vecino) => vecino && pegadoA(posicion, vecino))) return curva;
  return { ...curva, puntos: [...curva.puntos, posicion], precisiones: [...curva.precisiones, lectura.precisionM] };
}
