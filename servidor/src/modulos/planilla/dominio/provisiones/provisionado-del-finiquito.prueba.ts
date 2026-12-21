import { describe, expect, it } from 'vitest';
import { provisionadoDelFiniquito } from './provisionado-del-finiquito.js';

describe('provisionadoDelFiniquito', () => {
  it('suma el saldo de la cadena y el devengo de la propia planilla', () => {
    expect(provisionadoDelFiniquito({ saldoDeLaCadenaCentavos: 100_000, devengoPropioCentavos: 25_000 })).toBe(125_000);
  });

  it('nunca baja de cero: un saldo deudor no se provisiona', () => {
    expect(provisionadoDelFiniquito({ saldoDeLaCadenaCentavos: -5_000, devengoPropioCentavos: 0 })).toBe(0);
  });
});
