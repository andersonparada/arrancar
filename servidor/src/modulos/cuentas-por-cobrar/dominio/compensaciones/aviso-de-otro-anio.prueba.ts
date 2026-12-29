import { describe, expect, it } from 'vitest';
import { avisoDeOtroAnio } from './reglas.js';

describe('anular una compensación', () => {
  it('de un año anterior avisa al contador; del mismo año no', () => {
    expect(avisoDeOtroAnio('2027-02-01', '2027-12-31')).toEqual([]);
    expect(avisoDeOtroAnio('2026-12-31', '2027-01-01')[0]).toContain('es de 2026');
  });
});
