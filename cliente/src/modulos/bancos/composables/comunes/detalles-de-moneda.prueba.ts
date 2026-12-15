import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { detallesDeMoneda } from './detalles-de-moneda';

// Da formato con `formatearFecha`/`formatearMonto`, que leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

describe('detalles de moneda de un movimiento', () => {
  it('no agrega nada a un movimiento en quetzales', () => {
    expect(
      detallesDeMoneda({ moneda: 'GTQ', tipoDeCambio: '1', montoEnQuetzales: '10.00', fechaDelTipoDeCambio: null }),
    ).toEqual([]);
  });

  it('muestra la moneda, el tipo con su día y el equivalente en quetzales', () => {
    const detalles = detallesDeMoneda({
      moneda: 'USD',
      tipoDeCambio: '7.64489',
      montoEnQuetzales: '764.49',
      fechaDelTipoDeCambio: '2026-11-20',
    });
    expect(detalles.map((d) => d.etiqueta)).toEqual(['Moneda', 'Tipo de cambio', 'Equivale a']);
    expect(detalles[1]!.valor).toContain('7.64489');
    expect(detalles[1]!.valor).toContain('20/11/2026');
    expect(detalles[2]!.valor).toContain('764.49');
  });
});
