import { describe, expect, it } from 'vitest';
import type { ContratoQueQuedara } from '../../core/contratos/parcelas.contratos.js';
import { ContratoConRentaDevengada } from './errores-de-renta-en-especie.js';
import { exigirRentaSinAfectar, type RentaVigenteDeContrato } from './reglas-de-cambio-de-contrato.js';

const renta = (cambios: Partial<RentaVigenteDeContrato> = {}): RentaVigenteDeContrato => ({
  mes: '2026-05-01',
  cantidad: '10',
  cicloId: 'c1',
  parcelasDelCiclo: ['p1'],
  ...cambios,
});

const quedara = (cambios: Partial<ContratoQueQuedara> = {}): ContratoQueQuedara => ({
  clase: 'arrendamiento',
  formaDeRenta: 'especie_cantidad',
  cantidadPorPeriodo: '10',
  fechaDeInicio: '2026-01-01',
  ultimoDia: '2026-12-31',
  parcelaIds: ['p1', 'p2'],
  ...cambios,
});

describe('exigirRentaSinAfectar', () => {
  it('sin renta vigente todo cambio pasa, hasta la anulación', () => {
    expect(() => exigirRentaSinAfectar([], null)).not.toThrow();
    expect(() => exigirRentaSinAfectar([], quedara({ formaDeRenta: 'dinero' }))).not.toThrow();
  });

  it('un cambio que respeta la renta pasa', () => {
    expect(() => exigirRentaSinAfectar([renta()], quedara())).not.toThrow();
    expect(() => exigirRentaSinAfectar([renta()], quedara({ ultimoDia: '2026-05-15' }))).not.toThrow();
    expect(() => exigirRentaSinAfectar([renta()], quedara({ ultimoDia: null }))).not.toThrow();
  });

  it.each([
    ['anular', null],
    ['pasar a dinero', quedara({ formaDeRenta: 'dinero' })],
    ['volverlo aparcería', quedara({ clase: 'aparceria' })],
    ['terminar antes del mes', quedara({ ultimoDia: '2026-04-30' })],
    ['empezar después del mes', quedara({ fechaDeInicio: '2026-06-01' })],
    ['bajar lo pactado', quedara({ cantidadPorPeriodo: '9.9999' })],
    ['quitar las parcelas del ciclo', quedara({ parcelaIds: ['p9'] })],
  ])('rechaza %s', (_nombre, cambio) => {
    expect(() => exigirRentaSinAfectar([renta()], cambio)).toThrow(ContratoConRentaDevengada);
  });

  it('suma lo devengado en el mes entre destinos, y la bolsa no pide parcelas', () => {
    const repartida = [renta({ cantidad: '6' }), renta({ cantidad: '6', cicloId: null, parcelasDelCiclo: [] })];

    expect(() => exigirRentaSinAfectar(repartida, quedara({ cantidadPorPeriodo: '12' }))).not.toThrow();
    expect(() => exigirRentaSinAfectar(repartida, quedara({ cantidadPorPeriodo: '11' }))).toThrow(
      ContratoConRentaDevengada,
    );
    expect(() => exigirRentaSinAfectar([repartida[1]!], quedara({ parcelaIds: ['p9'] }))).not.toThrow();
  });

  it('el porcentaje no tiene tope de cantidad', () => {
    expect(() =>
      exigirRentaSinAfectar([renta({ cantidad: '500' })], quedara({ formaDeRenta: 'especie_porcentaje' })),
    ).not.toThrow();
  });
});
