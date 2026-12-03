import { describe, expect, it } from 'vitest';
import type { ComponenteEnEdicion } from './edicion-de-producto';
import { errorDeComponente } from './errores-de-combo';

const lineas: ComponenteEnEdicion[] = [
  { productoId: 'a', cantidad: '1' },
  { productoId: null, cantidad: '1' },
  { productoId: 'b', cantidad: '1,5' },
];

describe('errores de las líneas del combo', () => {
  it('lleva el error de la cantidad a su línea', () => {
    const errores = { 'componentes.0.cantidad': 'Use hasta 4 decimales.' };
    expect(errorDeComponente(errores, lineas, { indice: 0, campo: 'cantidad' })).toBe('Use hasta 4 decimales.');
    expect(errorDeComponente(errores, lineas, { indice: 2, campo: 'cantidad' })).toBeUndefined();
  });

  it('las líneas sin producto no cuentan para la posición del servidor', () => {
    const errores = { 'componentes.1.cantidad': 'Cantidad inválida.' };
    expect(errorDeComponente(errores, lineas, { indice: 2, campo: 'cantidad' })).toBe('Cantidad inválida.');
    expect(errorDeComponente(errores, lineas, { indice: 1, campo: 'cantidad' })).toBeUndefined();
  });
});
