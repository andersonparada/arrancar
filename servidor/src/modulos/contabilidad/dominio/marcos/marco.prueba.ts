import { describe, expect, it } from 'vitest';
import { edicionPorOmision, MarcoInvalido, marcoValido, rotuloDelMarco } from './marco.js';
import { marcoVigente, type MarcoDesde } from './marco-vigente.js';

describe('marcoValido', () => {
  it('con NIIF Pymes propone la edición del ejercicio: 2015 antes de 2027 y 2025 desde entonces', () => {
    expect(marcoValido(2026, { marco: 'niif_pymes' })).toEqual({ marco: 'niif_pymes', edicion: '2015' });
    expect(marcoValido(2027, { marco: 'niif_pymes' })).toEqual({ marco: 'niif_pymes', edicion: '2025' });
    expect(edicionPorOmision(2030)).toBe('2025');
  });

  it('respeta la edición que se elige', () => {
    expect(marcoValido(2026, { marco: 'niif_pymes', edicion: '2025' }).edicion).toBe('2025');
  });

  it('la base fiscal no lleva edición', () => {
    expect(marcoValido(2026, { marco: 'base_fiscal' })).toEqual({ marco: 'base_fiscal', edicion: null });
    expect(() => marcoValido(2026, { marco: 'base_fiscal', edicion: '2015' })).toThrow(MarcoInvalido);
  });
});

describe('rotuloDelMarco', () => {
  it('dice la base fiscal o la edición de la NIIF para las Pymes', () => {
    expect(rotuloDelMarco({ marco: 'base_fiscal', edicion: null })).toBe('Preparados sobre base fiscal');
    expect(rotuloDelMarco({ marco: 'niif_pymes', edicion: '2025' })).toBe(
      'Preparados conforme a la NIIF para las Pymes (IASB), edición 2025',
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
