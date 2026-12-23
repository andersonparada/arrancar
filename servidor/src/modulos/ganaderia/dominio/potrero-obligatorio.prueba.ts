import { describe, expect, it } from 'vitest';
import { PotreroObligatorio } from './errores-de-animales.js';
import { exigirPotrero } from './potrero-obligatorio.js';

describe('el potrero obligatorio', () => {
  it('sin la opción, el potrero se puede dejar vacío', () => {
    expect(() => exigirPotrero(null, false, 'parcelaId')).not.toThrow();
  });

  it('con la opción, falta el potrero y el error señala el campo del formulario', () => {
    expect(() => exigirPotrero(null, true, 'parcelaDeDestinoId')).toThrow(
      expect.objectContaining({ codigo: 'potrero_obligatorio', detalles: { campo: 'parcelaDeDestinoId' } }),
    );
    expect(() => exigirPotrero(null, true, 'parcelaId')).toThrow(PotreroObligatorio);
  });

  it('con la opción y el potrero elegido, pasa', () => {
    expect(() => exigirPotrero('una-parcela', true, 'parcelaId')).not.toThrow();
  });
});
