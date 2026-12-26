import { describe, expect, it } from 'vitest';
import { etiquetaDeOcultar } from './edicion-de-reportes';

describe('el interruptor de las columnas sin datos', () => {
  it('habla en singular cuando es una sola', () => {
    expect(etiquetaDeOcultar(1)).toBe('Ocultar la columna sin datos');
    expect(etiquetaDeOcultar(3)).toBe('Ocultar las 3 columnas sin datos');
  });
});
