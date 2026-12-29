import { randomUUID } from 'node:crypto';
import { cuadrado } from '../../modulos/parcelas/dominio/dibujo/figuras-de-prueba.soporte.js';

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
