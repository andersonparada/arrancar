import { describe, expect, it } from 'vitest';
import { avisosDeLoGuardado } from './avisos-de-lo-guardado';

describe('avisosDeLoGuardado', () => {
  it('no repite el mismo aviso de varias personas y deja fuera lo que no trae', () => {
    expect(avisosDeLoGuardado([{ aviso: 'Domingo' }, {}, { aviso: 'Domingo' }])).toEqual(['Domingo']);
    expect(avisosDeLoGuardado([{}])).toEqual([]);
  });
});
