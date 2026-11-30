import { describe, expect, it } from 'vitest';
import { edicionPorOmision, MarcoInvalido, marcoValido, rotuloDelMarco } from './marco.js';
import { marcoVigente, type MarcoDesde } from './marco-vigente.js';

describe('marcoValido', () => {
  it('con NIIF Pymes propone la edición del ejercicio: 2015 antes de 2027 y 2025 desde entonces', () => {
    expect(marcoValido(2026, { marco: 'niif_pymes' })).toEqual({ marco: 'niif_pymes', edicion: '2015' });
    expect(marcoValido(2027, { marco: 'niif_pymes' })).toEqual({ marco: 'niif_pymes', edicion: '2025' });
    expect(edicionPorOmision(2030)).toBe('2025');
  });

  it('respeta la edición que se elige: la 2025 se puede aplicar anticipadamente desde el ejercicio 2025', () => {
    expect(marcoValido(2026, { marco: 'niif_pymes', edicion: '2025' }).edicion).toBe('2025');
    expect(marcoValido(2025, { marco: 'niif_pymes', edicion: '2025' }).edicion).toBe('2025');
  });

  it('desde el ejercicio 2027 rechaza la edición 2015', () => {
    expect(() => marcoValido(2027, { marco: 'niif_pymes', edicion: '2015' })).toThrow(MarcoInvalido);
    expect(() => marcoValido(2030, { marco: 'niif_pymes', edicion: '2015' })).toThrow(MarcoInvalido);
  });

  it('antes del ejercicio 2025 rechaza la edición 2025', () => {
    expect(() => marcoValido(2024, { marco: 'niif_pymes', edicion: '2025' })).toThrow(MarcoInvalido);
  });

  it('la base fiscal no lleva edición', () => {
    expect(marcoValido(2026, { marco: 'base_fiscal' })).toEqual({ marco: 'base_fiscal', edicion: null });
    expect(() => marcoValido(2026, { marco: 'base_fiscal', edicion: '2015' })).toThrow(MarcoInvalido);
  });
});

describe('rotuloDelMarco', () => {
  it('dice la base fiscal o la edición de la NIIF para las Pymes', () => {
    expect(rotuloDelMarco({ marco: 'base_fiscal', edicion: null })).toBe('Preparados sobre base fiscal');
    expect(rotuloDelMarco({ marco: 'niif_pymes', edicion: '2015' })).toBe(
      'Preparados conforme a la NIIF para las Pymes (IASB), edición 2015',
    );
    expect(rotuloDelMarco({ marco: 'niif_pymes', edicion: '2025' }, 2027)).toBe(
      'Preparados conforme a la Norma de Contabilidad NIIF para las PYMES (IASB), tercera edición (2025)',
    );
  });

  it('con la edición 2025 antes de 2027 dice que se aplicó anticipadamente', () => {
    expect(rotuloDelMarco({ marco: 'niif_pymes', edicion: '2025' }, 2026)).toBe(
      'Preparados conforme a la Norma de Contabilidad NIIF para las PYMES (IASB), tercera edición (2025), aplicada anticipadamente',
    );
  });
});

describe('marcoVigente', () => {
  const filas: MarcoDesde[] = [
    { desdeEjercicio: 2025, marco: 'base_fiscal', edicion: null },
    { desdeEjercicio: 2027, marco: 'niif_pymes', edicion: '2025' },
  ];

  it('rige el de la fila más reciente que no pasa del ejercicio, sin importar el orden de las filas', () => {
    const desordenadas = [...filas].reverse();

    expect(marcoVigente({ filas: desordenadas, ejercicio: 2026, porOmision: 'niif_pymes' }).marco).toBe('base_fiscal');
    expect(marcoVigente({ filas: desordenadas, ejercicio: 2028, porOmision: 'base_fiscal' })).toEqual({
      marco: 'niif_pymes',
      edicion: '2025',
    });
  });

  it('una fila con la edición 2015 de 2026 rige con la 2025 desde 2027', () => {
    const deDosMilVeintiseis: MarcoDesde[] = [{ desdeEjercicio: 2026, marco: 'niif_pymes', edicion: '2015' }];

    expect(marcoVigente({ filas: deDosMilVeintiseis, ejercicio: 2026, porOmision: 'niif_pymes' }).edicion).toBe('2015');
    expect(marcoVigente({ filas: deDosMilVeintiseis, ejercicio: 2027, porOmision: 'niif_pymes' }).edicion).toBe('2025');
    expect(marcoVigente({ filas: deDosMilVeintiseis, ejercicio: 2031, porOmision: 'niif_pymes' }).edicion).toBe('2025');
  });

  it('una fila de 2025 aplicada antes sigue con la 2025', () => {
    const filas: MarcoDesde[] = [{ desdeEjercicio: 2026, marco: 'niif_pymes', edicion: '2025' }];

    expect(marcoVigente({ filas, ejercicio: 2026, porOmision: 'niif_pymes' }).edicion).toBe('2025');
  });

  it('antes de la primera fila o sin filas rige el de la instalación, con la edición del ejercicio', () => {
    expect(marcoVigente({ filas, ejercicio: 2024, porOmision: 'niif_pymes' })).toEqual({
      marco: 'niif_pymes',
      edicion: '2015',
    });
    expect(marcoVigente({ filas: [], ejercicio: 2026, porOmision: 'base_fiscal' })).toEqual({
      marco: 'base_fiscal',
      edicion: null,
    });
  });
});
