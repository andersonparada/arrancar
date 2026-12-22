import { describe, expect, it } from 'vitest';
import { formatoDeTramos, textoDeTramos, tramosDesdeTexto } from './tramos';

describe('tramos de antigüedad', () => {
  it('lee los días separados por comas o espacios', () => {
    expect(tramosDesdeTexto('30, 60,90 ')).toEqual([30, 60, 90]);
    expect(tramosDesdeTexto('15 45')).toEqual([15, 45]);
  });

  it('no acepta texto vacío, cero, decimales ni letras', () => {
    for (const texto of ['', '0, 30', '30.5', 'treinta', '30, -60']) expect(tramosDesdeTexto(texto)).toBeNull();
  });

  it('se lee como una lista de días', () => {
    expect(textoDeTramos([30, 60])).toBe('30, 60');
    expect(formatoDeTramos([30, 60])).toBe('30, 60 días');
    expect(textoDeTramos(null)).toBe('');
  });
});
