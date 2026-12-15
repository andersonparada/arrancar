import { describe, expect, it } from 'vitest';
import { erroresEnPantalla } from './errores-de-division';

describe('erroresEnPantalla', () => {
  it('lleva el error del índice enviado a la parcela que se ve en pantalla', () => {
    // Pantalla: A (0), B (1), C (2); solo B y C llevan cifra y se enviaron.
    const errores = { 'parcelas.0.cantidad': 'Máximo 2 decimales.', 'parcelas.1.unidad': 'Elija la unidad.' };
    expect(erroresEnPantalla(errores, [1, 2])).toEqual({
      'parcelas.1.cantidad': 'Máximo 2 decimales.',
      'parcelas.2.unidad': 'Elija la unidad.',
    });
  });

  it('deja igual lo que no es de una parcela o no tiene equivalente', () => {
    const errores = { codigo: 'Ya existe.', parcelas: 'Elija una.', 'parcelas.5.cantidad': 'x' };
    expect(erroresEnPantalla(errores, [0])).toEqual(errores);
  });
});
