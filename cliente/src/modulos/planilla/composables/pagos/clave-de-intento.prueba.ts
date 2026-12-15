import { describe, expect, it } from 'vitest';
import { claveParaElIntento } from './clave-de-intento';

describe('claveParaElIntento', () => {
  it('reusa la clave si el contenido es el mismo', () => {
    const primera = claveParaElIntento(null, { a: 1 }, () => 'uno');
    expect(claveParaElIntento(primera, { a: 1 }, () => 'dos').clave).toBe('uno');
  });

  it('genera otra si el contenido cambió', () => {
    const primera = claveParaElIntento(null, { a: 1 }, () => 'uno');
    expect(claveParaElIntento(primera, { a: 2 }, () => 'dos').clave).toBe('dos');
  });
});
