import { describe, expect, it } from 'vitest';
import type { ComparacionDeEscalon, EscalonDeSuspension } from './cifras.js';
import { escalonQueCorresponde } from './escala-de-suspension.js';

const escalon = (
  antiguedadMinimaMeses: number,
  mesesCubiertos: number,
  comparacion: ComparacionDeEscalon,
): EscalonDeSuspension => ({
  id: String(antiguedadMinimaMeses),
  antiguedadMinimaMeses,
  comparacion,
  mesesCubiertos,
  porcentaje: '50.0000',
  vigenteDesde: '2026-01-01',
  version: 2,
  fuente: 'CT art. 67',
});

/** Versión 2 de la semilla 2026: más de 2 meses → 1; 6 meses → 2; 9 meses → 3. */
const escala = [escalon(9, 3, 'mayor_o_igual'), escalon(2, 1, 'mayor'), escalon(6, 2, 'mayor_o_igual')];

const cubre = (desde: string, hasta: string) => escalonQueCorresponde(escala, { desde, hasta })?.mesesCubiertos ?? null;

describe('escalonQueCorresponde (CT art. 67, versión 2 de 2026)', () => {
  it('exactamente 2 meses no cubre nada; 2 meses y 1 día cubre 1 mes', () => {
    expect(cubre('2026-01-15', '2026-03-15')).toBeNull();
    expect(cubre('2026-01-15', '2026-03-16')).toBe(1);
  });

  it('exactamente 6 meses cubre 2 y la víspera cubre 1', () => {
    expect(cubre('2026-01-15', '2026-07-15')).toBe(2);
    expect(cubre('2026-01-15', '2026-07-14')).toBe(1);
  });

  it('exactamente 9 meses cubre 3 y la víspera cubre 2', () => {
    expect(cubre('2026-01-15', '2026-10-15')).toBe(3);
    expect(cubre('2026-01-15', '2026-10-14')).toBe(2);
  });

  it('con mucha antigüedad cubre el último escalón', () => {
    expect(cubre('2015-01-15', '2026-10-15')).toBe(3);
  });

  it('con menos de 2 meses, o sin escala, no hay cobertura', () => {
    expect(cubre('2026-02-01', '2026-03-01')).toBeNull();
    expect(escalonQueCorresponde([], { desde: '2020-01-01', hasta: '2026-01-01' })).toBeNull();
  });

  it('la versión 1 (el mínimo se incluye) sí cubría con exactamente 2 meses', () => {
    const antigua = [escalon(2, 1, 'mayor_o_igual')];
    expect(escalonQueCorresponde(antigua, { desde: '2026-01-15', hasta: '2026-03-15' })?.mesesCubiertos).toBe(1);
  });
});
