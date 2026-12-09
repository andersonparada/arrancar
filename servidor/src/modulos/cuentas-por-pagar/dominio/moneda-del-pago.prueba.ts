import { describe, expect, it } from 'vitest';
import { MontoSinEquivalenteEnElPago, PagoEntreMonedasExtranjeras } from './errores-de-pagos-en-moneda.js';
import { convertirPago, enLaApertura, enQuetzales, repartirAlReaplicar } from './moneda-del-pago.js';
import { repartirPorMayorResiduo } from './reparto-de-montos.js';

const base = { tipoDeReferencia: '7.5' };

describe('un pago en quetzales', () => {
  it('lleva tipo uno y cada línea paga y liquida lo mismo', () => {
    const pago = convertirPago({
      ...{ monedaDeLosCargos: 'GTQ', monedaDeLaCuenta: 'GTQ', tipoDeCambio: '1', tipoDeReferencia: null },
      montosCentavos: [10_000, 5_050],
    });

    expect(pago).toEqual(enQuetzales([10_000, 5_050]));
    expect(pago).toMatchObject({ tipoDeCambio: '1', montoPagadoCentavos: 15_050, montoEnQuetzalesCentavos: 15_050 });
  });
});

describe('un pago en la misma moneda extranjera', () => {
  const entrada = { ...base, monedaDeLosCargos: 'USD', monedaDeLaCuenta: 'USD', tipoDeCambio: '7.5' };

  it('paga lo mismo que debe y su equivalente es el del tipo de referencia', () => {
    const pago = convertirPago({ ...entrada, montosCentavos: [10_000, 5_000] });

    expect(pago.lineas).toEqual([
      { montoPagadoCentavos: 10_000, montoEnQuetzalesCentavos: 75_000 },
      { montoPagadoCentavos: 5_000, montoEnQuetzalesCentavos: 37_500 },
    ]);
    expect(pago).toMatchObject({
      montoPagadoCentavos: 15_000,
      montoEnQuetzalesCentavos: 112_500,
      tipoDeReferencia: '7.5',
    });
  });

  it('con el equivalente de Bancos reparte ese total entre las líneas, sin perder un centavo', () => {
    const pago = convertirPago({ ...entrada, montosCentavos: [1, 1, 1], equivalenteDeBancosCentavos: 23 });

    expect(pago.lineas.map(({ montoEnQuetzalesCentavos }) => montoEnQuetzalesCentavos)).toEqual([8, 8, 7]);
    expect(pago.montoEnQuetzalesCentavos).toBe(23);
  });
});

describe('un pago cruzado', () => {
  it('deuda en dólares y cuenta en quetzales: cada línea paga sus quetzales al tipo acordado', () => {
    const pago = convertirPago({
      ...{ monedaDeLosCargos: 'USD', monedaDeLaCuenta: 'GTQ', tipoDeCambio: '7.7', tipoDeReferencia: '7.5' },
      montosCentavos: [10_000, 333],
    });

    expect(pago.lineas).toEqual([
      { montoPagadoCentavos: 77_000, montoEnQuetzalesCentavos: 77_000 },
      { montoPagadoCentavos: 2_564, montoEnQuetzalesCentavos: 2_564 },
    ]);
    expect(pago).toMatchObject({
      moneda: 'GTQ',
      monedaDeLosCargos: 'USD',
      tipoDeReferencia: '7.5',
      tipoDeCambio: '7.7',
    });
  });

  it('deuda en quetzales y cuenta en dólares: sale de la cuenta lo que valen los quetzales al tipo acordado', () => {
    const pago = convertirPago({
      ...{ monedaDeLosCargos: 'GTQ', monedaDeLaCuenta: 'USD', tipoDeCambio: '7.6', tipoDeReferencia: '7.5' },
      montosCentavos: [76_000, 3_800],
    });

    expect(pago.lineas).toEqual([
      { montoPagadoCentavos: 10_000, montoEnQuetzalesCentavos: 76_000 },
      { montoPagadoCentavos: 500, montoEnQuetzalesCentavos: 3_800 },
    ]);
    expect(pago).toMatchObject({ montoPagadoCentavos: 10_500, montoEnQuetzalesCentavos: 79_800 });
  });

  it('entre dos monedas extranjeras distintas no hay conversión', () => {
    const entrada = { ...base, monedaDeLosCargos: 'USD', monedaDeLaCuenta: 'EUR', tipoDeCambio: '7.5' };

    expect(() => convertirPago({ ...entrada, montosCentavos: [100] })).toThrow(PagoEntreMonedasExtranjeras);
  });
});

describe('la cuenta de apertura', () => {
  it('liquida cada cargo al tipo de su documento y deja la moneda de los cargos', () => {
    const pago = enLaApertura([
      { montoCentavos: 10_000, moneda: 'USD', tipoDeCambio: '7.64' },
      { montoCentavos: 5_000, moneda: 'USD', tipoDeCambio: '7.64' },
    ]);

    expect(pago).toMatchObject({
      moneda: 'USD',
      monedaDeLosCargos: 'USD',
      tipoDeCambio: '7.64',
      tipoDeReferencia: null,
    });
    expect(pago.lineas.map(({ montoEnQuetzalesCentavos }) => montoEnQuetzalesCentavos)).toEqual([76_400, 38_200]);
  });
});

describe('montos que se quedan en cero al convertir', () => {
  it('una línea de centavos pagada desde una cuenta en dólares se rechaza por campo, en vez de guardar cero', () => {
    const entrada = { monedaDeLosCargos: 'GTQ', monedaDeLaCuenta: 'USD', tipoDeCambio: '7.6', tipoDeReferencia: '7.6' };

    expect(() => convertirPago({ ...entrada, montosCentavos: [76_000, 3] })).toThrow(MontoSinEquivalenteEnElPago);
    expect(() => convertirPago({ ...entrada, montosCentavos: [76_000, 3] })).toThrow(
      expect.objectContaining({ detalles: { campo: 'aplicaciones.1.monto' } }),
    );
  });

  it('al reaplicar, una línea que se redondea a cero se rechaza', () => {
    expect(() =>
      repartirAlReaplicar([100_000, 1], { montoPagadoCentavos: 7_500, montoEnQuetzalesCentavos: 57_000 }),
    ).toThrow(MontoSinEquivalenteEnElPago);
  });
});

describe('reaplicar un pago', () => {
  it('reparte lo mismo que salió de la cuenta y lo mismo que se liquidó entre los nuevos cargos', () => {
    const lineas = repartirAlReaplicar([300, 700], { montoPagadoCentavos: 7_500, montoEnQuetzalesCentavos: 1_001 });

    expect(lineas).toEqual([
      { montoPagadoCentavos: 2_250, montoEnQuetzalesCentavos: 300 },
      { montoPagadoCentavos: 5_250, montoEnQuetzalesCentavos: 701 },
    ]);
  });
});

describe('el reparto por mayor residuo', () => {
  it('siempre suma el total', () => {
    expect(repartirPorMayorResiduo([1, 1, 1], 10)).toEqual([4, 3, 3]);
    expect(repartirPorMayorResiduo([5, 5], 11).reduce((a, b) => a + b, 0)).toBe(11);
  });

  it('no reparte entre partes que no suman nada', () => {
    expect(() => repartirPorMayorResiduo([0, 0], 10)).toThrow(RangeError);
  });
});
