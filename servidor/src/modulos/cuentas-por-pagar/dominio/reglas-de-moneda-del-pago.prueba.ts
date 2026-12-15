import { describe, expect, it } from 'vitest';
import {
  FormaDePagoSoloEnQuetzales,
  MonedaDeLaNotaDistinta,
  MonedaDistintaEnLaReaplicacion,
  MonedasMezcladasEnElPago,
  TipoDeCambioDelPagoNoEditable,
} from './errores-de-pagos-en-moneda.js';
import {
  exigirCargosEnQuetzales,
  exigirMonedaDeLaNota,
  exigirMonedaDeLaReaplicacion,
  monedaDeLosCargos,
  tipoAcordadoDelPago,
} from './reglas-de-moneda-del-pago.js';

describe('la moneda de los cargos', () => {
  it('es la de todos, y un pago de quetzales sin cargos no existe pero no rompe', () => {
    expect(monedaDeLosCargos(['USD', 'USD'])).toBe('USD');
    expect(monedaDeLosCargos([])).toBe('GTQ');
  });

  it('no mezcla monedas (PU-12)', () => {
    expect(() => monedaDeLosCargos(['USD', 'GTQ'])).toThrow(MonedasMezcladasEnElPago);
  });
});

describe('las formas que solo pagan quetzales', () => {
  it('aceptan cargos en quetzales y rechazan uno extranjero', () => {
    expect(() => exigirCargosEnQuetzales('El efectivo', ['GTQ', 'GTQ'])).not.toThrow();
    expect(() => exigirCargosEnQuetzales('El efectivo', ['GTQ', 'USD'])).toThrow(FormaDePagoSoloEnQuetzales);
  });
});

describe('la nota ligada y la reaplicación', () => {
  it('la nota paga cargos de su moneda', () => {
    expect(() => exigirMonedaDeLaNota('USD', 'USD')).not.toThrow();
    expect(() => exigirMonedaDeLaNota('USD', 'GTQ')).toThrow(MonedaDeLaNotaDistinta);
  });

  it('reaplicar queda dentro de la moneda de los cargos del pago', () => {
    expect(() => exigirMonedaDeLaReaplicacion('USD', ['USD'])).not.toThrow();
    expect(() => exigirMonedaDeLaReaplicacion('USD', ['USD', 'GTQ'])).toThrow(MonedaDistintaEnLaReaplicacion);
  });
});

describe('el tipo acordado del pago', () => {
  const cruzado = { monedaDeLosCargos: 'USD', monedaDeLaCuenta: 'GTQ' };

  it('sin tipo escrito usa la referencia', () => {
    expect(tipoAcordadoDelPago(undefined, cruzado)).toBeNull();
    expect(tipoAcordadoDelPago('  ', cruzado)).toBeNull();
  });

  it('se escribe solo cuando se cruza', () => {
    expect(tipoAcordadoDelPago('7.70', cruzado)).toBe('7.7');
    expect(() => tipoAcordadoDelPago('7.7', { monedaDeLosCargos: 'USD', monedaDeLaCuenta: 'USD' })).toThrow(
      TipoDeCambioDelPagoNoEditable,
    );
    expect(() => tipoAcordadoDelPago('7.7', { monedaDeLosCargos: 'GTQ', monedaDeLaCuenta: 'GTQ' })).toThrow(
      TipoDeCambioDelPagoNoEditable,
    );
  });

  it('revisa que sea un tipo de cambio válido', () => {
    expect(() => tipoAcordadoDelPago('abc', cruzado)).toThrow();
    expect(() => tipoAcordadoDelPago('0', cruzado)).toThrow();
  });
});
