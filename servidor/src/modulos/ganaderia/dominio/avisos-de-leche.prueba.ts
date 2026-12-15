import { describe, expect, it } from 'vitest';
import { avisosDelOrdeno } from './avisos-de-leche.js';

const datos = (cambios: Partial<Parameters<typeof avisosDelOrdeno>[0]> = {}) => ({
  litrosConsumoInterno: '0.00',
  litrosDescartados: '0.00',
  hembrasEnRetiro: 0,
  regimenGeneral: true,
  ...cambios,
});

describe('los avisos del ordeño', () => {
  it('en régimen general, el consumo interno avisa del retiro gravado con IVA (art. 3 num. 6 y 9)', () => {
    const [aviso] = avisosDelOrdeno(datos({ litrosConsumoInterno: '5.00' }));

    expect(aviso).toContain('art. 3 num. 6');
    expect(aviso).toContain('art. 3 num. 9');
  });

  it('fuera del régimen general, o sin consumo interno, no avisa del IVA', () => {
    expect(avisosDelOrdeno(datos({ litrosConsumoInterno: '5.00', regimenGeneral: false }))).toEqual([]);
    expect(avisosDelOrdeno(datos())).toEqual([]);
  });

  it('con hembras en retiro y nada descartado, avisa que su leche va a descarte', () => {
    expect(avisosDelOrdeno(datos({ hembrasEnRetiro: 2 }))).toEqual([expect.stringContaining('2 hembra(s)')]);
    expect(avisosDelOrdeno(datos({ hembrasEnRetiro: 2, litrosDescartados: '8.00' }))).toEqual([]);
  });
});
