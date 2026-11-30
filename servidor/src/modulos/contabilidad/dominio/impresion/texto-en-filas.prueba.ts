import { describe, expect, it } from 'vitest';
import { CARACTERES_MAXIMOS_POR_CELDA, partirFila } from './texto-en-filas.js';

describe('partirFila', () => {
  it('ningún renglón pasa de lo que el pincel dibuja sin cortar, aun en columnas anchas', () => {
    const columnas = [
      { titulo: 'Número', peso: 28, alinear: 'left' as const },
      { titulo: 'Detalle', peso: 72, alinear: 'left' as const },
    ];
    const motivo = Array.from({ length: 60 }, (_, i) => `palabra${i}`).join(' ');
    const filas = partirFila({ celdas: ['1', motivo], estilo: 'normal' }, columnas);
    expect(filas.length).toBeGreaterThan(1);
    for (const fila of filas) expect(fila.celdas[1]!.length).toBeLessThanOrEqual(CARACTERES_MAXIMOS_POR_CELDA);
    expect(filas.map((f) => f.celdas[1]).join(' ')).toBe(motivo);
  });
});
