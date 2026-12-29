import { randomUUID } from 'node:crypto';
import { cuadrado, dentado, rectangulo } from '../../modulos/parcelas/dominio/dibujo/figuras-de-prueba.soporte.js';

/** El cuerpo de una caminata de esquinas sobre un cuadrado de `lado` metros. */
export const cuerpoDeDibujo = (cambios: Record<string, unknown> = {}, lado = 100): Record<string, unknown> => ({
  claveDeIdempotencia: randomUUID(),
  metodo: 'esquinas',
  sistemaDeOrigen: 'wgs84',
  hechoEl: '2026-02-01',
  geometria: [[cuadrado(lado)]],
  esquinas: [1, 2, 3, 4].map((n) => ({ nombre: `Mojón ${n}`, precisionM: 5, lecturas: 20, corte: false })),
  errorDeCierreM: 2,
  ...cambios,
});

/** De archivo: un contorno con 4 huecos en zigzag de 497 vértices, lo que más cuesta simplificar. */
export const cuerpoConHuecos = {
  metodo: 'archivo',
  formatoDeArchivo: 'kml',
  nombreDeArchivo: 'huecos.kml',
  huellaDeArchivo: 'a'.repeat(64),
  geometria: [
    [
      rectangulo({ x: -10, y: -10, ancho: 1020, alto: 500 }),
      ...[0, 100, 200, 300].map((y) => dentado({ y, vertices: 497 })),
    ],
  ],
  esquinas: null,
  errorDeCierreM: null,
};
