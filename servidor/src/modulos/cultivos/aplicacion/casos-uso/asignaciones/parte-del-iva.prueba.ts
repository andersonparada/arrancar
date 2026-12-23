import { describe, expect, it } from 'vitest';
import { lineaDePrueba, movimientoDePrueba } from '../../../pruebas/dobles-de-asignaciones.js';
import { parteDelIva } from './parte-del-iva.js';

describe('parteDelIva', () => {
  it('toda la línea lleva exactamente su IVA no acreditable', () => {
    expect(parteDelIva(lineaDePrueba({ costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 }), 112_000)).toBe(
      12_000,
    );
  });

  it('una parte lleva la proporción, redondeada al centavo', () => {
    const linea = lineaDePrueba({ costoCentavos: 10_000, ivaNoAcreditableCentavos: 1_000 });

    expect(parteDelIva(linea, 5_000)).toBe(500);
    expect(parteDelIva(linea, 3_333)).toBe(333);
    expect(parteDelIva(linea, 3_335)).toBe(334);
  });

  it('la parte que completa la línea se lleva lo que falta: las partes suman su IVA', () => {
    const linea = lineaDePrueba({ costoCentavos: 10_000, ivaNoAcreditableCentavos: 1_000 });
    const primera = parteDelIva(linea, 3_335);
    const segunda = parteDelIva(linea, 3_335, { pendienteCentavos: 1_000 - primera, completa: false });
    const pendienteCentavos = 1_000 - primera - segunda;
    const ultima = parteDelIva(linea, 3_330, { pendienteCentavos, completa: true });

    expect([primera, segunda, ultima]).toEqual([334, 334, 332]);
  });

  it('una parte nunca pasa de lo que falta', () => {
    const linea = lineaDePrueba({ costoCentavos: 10_000, ivaNoAcreditableCentavos: 1_000 });

    expect(parteDelIva(linea, 5_000, { pendienteCentavos: 100, completa: false })).toBe(100);
  });

  it('sin IVA no acreditable, o en un movimiento de Bancos, es cero', () => {
    expect(parteDelIva(lineaDePrueba({ ivaNoAcreditableCentavos: 0 }), 40_000)).toBe(0);
    expect(parteDelIva(movimientoDePrueba(), 40_000)).toBe(0);
  });
});
