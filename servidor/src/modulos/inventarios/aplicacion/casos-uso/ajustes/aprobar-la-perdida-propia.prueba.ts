import { describe, expect, it } from 'vitest';
import { apruebaPorExcepcion, permiteLoPropio } from '../../../dominio/ajuste.js';

const REGLAS = { aprobarLoPropio: false, requiereAprobacion: true, aprobarSusPerdidas: true };
const suya = { creadoPor: 'ana', origen: 'produccion' as const };

describe('aprobar la pérdida que uno mismo anotó', () => {
  it('con el permiso es una excepción, que pide motivo', () => {
    expect(permiteLoPropio(REGLAS, 'produccion')).toBe(true);
    expect(apruebaPorExcepcion(REGLAS, suya, 'ana')).toBe(true);
  });

  it('sin el permiso no se puede', () => {
    expect(permiteLoPropio({ ...REGLAS, aprobarSusPerdidas: false }, 'produccion')).toBe(false);
  });

  it('el permiso no alcanza a los demás ajustes', () => {
    expect(permiteLoPropio(REGLAS, 'manual')).toBe(false);
    expect(permiteLoPropio(REGLAS, 'conteo')).toBe(false);
  });

  it('no es excepción si la empresa ya lo permite o la anotó otra persona', () => {
    expect(apruebaPorExcepcion({ ...REGLAS, aprobarLoPropio: true }, suya, 'ana')).toBe(false);
    expect(apruebaPorExcepcion(REGLAS, suya, 'beto')).toBe(false);
  });
});
