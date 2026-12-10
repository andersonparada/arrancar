import { describe, expect, it } from 'vitest';
import { aDiezmilesimas, deDiezmilesimas, dosisPorHectarea } from './dosis.js';
import { AplicacionInvalida } from './errores-de-aplicaciones.js';

describe('dosisPorHectarea', () => {
  it('2 litros en media hectárea son 4 litros por hectárea', () => {
    expect(dosisPorHectarea({ cantidad: '2', areaCentesimasM2: 500_000 })).toBe('4.0000');
  });

  it('una manzana (6,987.37 m²) con 1 kg da 1.4312 kg por hectárea', () => {
    expect(dosisPorHectarea({ cantidad: '1', areaCentesimasM2: 698_737 })).toBe('1.4312');
  });

  it('redondea al cuarto decimal', () => {
    expect(dosisPorHectarea({ cantidad: '1', areaCentesimasM2: 3_000_000 })).toBe('0.3333');
  });

  it('rechaza un área tan pequeña que la dosis no cabe', () => {
    expect(() => dosisPorHectarea({ cantidad: '99999999', areaCentesimasM2: 1 })).toThrow(AplicacionInvalida);
  });
});

describe('diezmilésimas', () => {
  it('ida y vuelta sin perder decimales', () => {
    expect(aDiezmilesimas('12.3456')).toBe(123_456n);
    expect(aDiezmilesimas('7')).toBe(70_000n);
    expect(deDiezmilesimas(123_456n)).toBe('12.3456');
    expect(deDiezmilesimas(5n)).toBe('0.0005');
  });
});
