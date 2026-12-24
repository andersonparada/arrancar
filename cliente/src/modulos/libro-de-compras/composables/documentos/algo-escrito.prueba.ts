import { describe, expect, it } from 'vitest';
import { hayAlgoEscrito } from './algo-escrito';
import { edicionVacia } from './edicion-de-documento';

describe('salir de «Registrar» (4C4)', () => {
  const vacia = () => edicionVacia(new Date(2027, 0, 4));

  it('con el formulario vacío no hay nada que perder, aunque cambien los datos que pone solo', () => {
    expect(hayAlgoEscrito(vacia())).toBe(false);
    expect(hayAlgoEscrito({ ...vacia(), fechaEmision: '2027-01-01' })).toBe(false);
  });

  it('un número o el monto de una línea sí se perderían', () => {
    expect(hayAlgoEscrito({ ...vacia(), numero: '15' })).toBe(true);
    const edicion = vacia();
    edicion.lineas[0]!.total = '100';
    expect(hayAlgoEscrito(edicion)).toBe(true);
  });
});
