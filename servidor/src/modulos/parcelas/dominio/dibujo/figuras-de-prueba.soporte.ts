/** Figuras de prueba dadas en metros GTM cerca de la capital y devueltas en longitud y latitud. */
import { desproyectar, proyectar, type Posicion } from './proyeccion.js';

const ORIGEN = proyectar('gtm', [-90.5, 14.6]);

export interface Rectangulo {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Sus cuatro esquinas en sentido antihorario, empezando por la de abajo a la izquierda. */
export function rectangulo({ x, y, ancho, alto }: Rectangulo): Posicion[] {
  const esquinas = [
    [x, y],
    [x + ancho, y],
    [x + ancho, y + alto],
    [x, y + alto],
  ] as const;
  return esquinas.map(([este, norte]) => desproyectar('gtm', { x: ORIGEN.x + este, y: ORIGEN.y + norte }));
}

export const cuadrado = (lado: number): Posicion[] => rectangulo({ x: 0, y: 0, ancho: lado, alto: lado });
