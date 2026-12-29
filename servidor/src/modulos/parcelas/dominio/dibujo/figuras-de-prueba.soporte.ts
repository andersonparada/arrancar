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

export interface Dentado {
  y: number;
  /** Sin contar el cierre. */
  vertices: number;
}

/**
 * La forma que más cuesta simplificar: un borde en zigzag de amplitud decreciente (cada vuelta de Douglas-Peucker
 * descarta un solo vértice), cerrado por arriba. Mide 1,000 m de ancho y 40 de alto desde `y`.
 */
export function dentado({ y, vertices }: Dentado): Posicion[] {
  const dientes = vertices - 2;
  const paso = 1000 / dientes;
  const borde = Array.from({ length: dientes }, (_, i) => {
    const alto = i % 2 === 0 ? 0 : ((dientes - i) / dientes) * 15 + 3;
    return { x: i * paso, y: y + alto };
  });
  return [...borde, { x: 1000, y: y + 40 }, { x: 0, y: y + 40 }].map(({ x, y: norte }) =>
    desproyectar('gtm', { x: ORIGEN.x + x, y: ORIGEN.y + norte }),
  );
}
