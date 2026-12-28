import { describe, expect, it } from 'vitest';
import { tramosQueCubre } from './tramos-cubiertos.js';

const primera = { relacionId: 'a', desde: '2027-03-01', hasta: '2027-03-02' };
const segunda = { relacionId: 'b', desde: '2027-03-04', hasta: '2027-03-06' };

describe('lo que cubre un recibo', () => {
  it('con una sola relación, la suya, no anota nada', () => {
    expect(tramosQueCubre([segunda, segunda], { propia: 'b', fechas: null })).toBeNull();
  });

  it('la ordinaria de quien se fue y volvió cubre las dos', () => {
    expect(tramosQueCubre([primera, segunda], { propia: 'b', fechas: null })).toEqual([primera, segunda]);
  });

  it('la complementaria cubre solo las que tienen una novedad suya', () => {
    const tramos = [primera, segunda];

    expect(tramosQueCubre(tramos, { propia: 'b', fechas: ['2027-03-05'] })).toBeNull();
    expect(tramosQueCubre(tramos, { propia: 'b', fechas: ['2027-03-01'] })).toEqual([primera]);
    expect(tramosQueCubre(tramos, { propia: 'b', fechas: ['2027-03-01', '2027-03-05'] })).toEqual(tramos);
    expect(tramosQueCubre(tramos, { propia: 'b', fechas: [] })).toBeNull();
  });
});
