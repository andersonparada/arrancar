import { describe, expect, it } from 'vitest';
import { lineaDePrueba, movimientoDePrueba } from '../../../pruebas/dobles-de-asignaciones.js';
import { parteDelIva } from './preparar-asignacion.js';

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

  it('sin IVA no acreditable, o en un movimiento de Bancos, es cero', () => {
    expect(parteDelIva(lineaDePrueba({ ivaNoAcreditableCentavos: 0 }), 40_000)).toBe(0);
    expect(parteDelIva(movimientoDePrueba(), 40_000)).toBe(0);
  });
});
