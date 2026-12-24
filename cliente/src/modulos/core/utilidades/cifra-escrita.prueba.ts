import { describe, expect, it } from 'vitest';
import { centavosDeMonto, errorDeCifra, errorDeMonto, SIN_SIGNO_MENOS } from './cifra-escrita';

describe('una cifra escrita, sin redondear ni adivinar', () => {
  it.each(['', '  ', '0', '100', '100.5', '100.550', '.5', '5.', '1,000.00', 'Q 1,000.55'])('«%s» sirve', (escrito) => {
    expect(errorDeMonto(escrito)).toBeNull();
  });

  it.each([
    ['-500', SIN_SIGNO_MENOS],
    ['-Q 5', SIN_SIGNO_MENOS],
    ['100.555', 'Use como máximo 2 decimales: la cifra no se redondea sola.'],
    ['1,5', expect.stringContaining('la coma solo separa miles')],
    ['1.000.50', expect.stringContaining('Escriba solo el número')],
  ])('«%s» se explica', (escrito, mensaje) => {
    expect(errorDeMonto(escrito)).toEqual(mensaje);
    expect(centavosDeMonto(escrito)).toBeNull();
  });

  it('da los centavos exactos; vacío es cero', () => {
    expect(['', '.5', '5.', '100.550', '1,000.07'].map(centavosDeMonto)).toEqual([0, 50, 500, 10055, 100007]);
  });

  it('cuenta los decimales que se piden', () => {
    expect(errorDeCifra('1.2345', 4)).toBeNull();
    expect(errorDeCifra('1.23456', 4)).toContain('4 decimales');
    expect(errorDeCifra('2.5', 0)).toContain('número entero');
    expect(errorDeCifra('2.0', 0)).toBeNull();
  });
});
