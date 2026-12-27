import { describe, expect, it } from 'vitest';
import { textoLegible } from './texto-legible.js';

describe('un mensaje como lo lee una persona', () => {
  it('escribe las fechas como la aplicación', () => {
    expect(textoLegible('Desde el 2026-12-27 hasta el 2027-01-05.')).toBe('Desde el 27/12/2026 hasta el 05/01/2027.');
  });

  it('quita los ceros de relleno de las cantidades y separa los miles', () => {
    expect(textoLegible('Quedan 120.0000 de 1500.5000 (hay 0.0000).')).toBe('Quedan 120 de 1,500.5 (hay 0).');
  });

  it('un monto conserva sus centavos', () => {
    expect(textoLegible('Debe Q 1500.0000 y Q 2.5000.')).toBe('Debe Q 1,500.00 y Q 2.50.');
  });

  it('no toca códigos, archivos ni cifras ya escritas', () => {
    for (const texto of [
      'La cuenta 1.1.01.000 no existe.',
      'Falta reporte-2026-01-01.xlsx',
      'Q 1,250.00 y 12.50 y 27.5578',
      '2026-01-01T10:00:00Z',
    ])
      expect(textoLegible(texto)).toBe(texto);
  });
});
