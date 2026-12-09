import { describe, expect, it } from 'vitest';
import type { EscalonDeSuspension } from './cifras.js';
import { escalonQueCorresponde } from './escala-de-suspension.js';

const escalon = (antiguedadMinimaMeses: number, mesesCubiertos: number): EscalonDeSuspension => ({
  id: String(antiguedadMinimaMeses),
  antiguedadMinimaMeses,
  mesesCubiertos,
  porcentaje: '50.0000',
  vigenteDesde: '2026-01-01',
  version: 1,
  fuente: 'CT art. 67',
});

const escala = [escalon(9, 4), escalon(2, 1), escalon(6, 2)];

describe('escalonQueCorresponde (CT art. 67, semilla 2026)', () => {
  it.each([
    [2, 1],
    [5, 1],
    [6, 2],
    [8, 2],
    [9, 4],
    [60, 4],
  ])('con %i meses de antigüedad cubre %i mes(es)', (antiguedad, meses) => {
    expect(escalonQueCorresponde(escala, antiguedad)?.mesesCubiertos).toBe(meses);
  });

  it('con menos antigüedad que el primer escalón no hay cobertura', () => {
    expect(escalonQueCorresponde(escala, 1)).toBeNull();
    expect(escalonQueCorresponde([], 12)).toBeNull();
  });
});
