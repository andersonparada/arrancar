import { describe, expect, it } from 'vitest';
import { conSoporteDeLaLinea } from './soporte-de-faltante.js';

const linea = (cantidad: bigint, soporteNumero: string | null, soporteArchivoId: string | null) =>
  conSoporteDeLaLinea({ cantidad, soporteNumero, soporteArchivoId });

describe('conSoporteDeLaLinea', () => {
  it('un faltante tiene soporte solo con número y archivo', () => {
    expect(linea(-1n, 'Acta 1', 'a')).toBe(true);
    expect(linea(-1n, 'Acta 1', null)).toBe(false);
    expect(linea(-1n, null, 'a')).toBe(false);
  });

  it('un sobrante no lo pide', () => {
    expect(linea(1n, 'Acta 1', 'a')).toBeNull();
  });
});
