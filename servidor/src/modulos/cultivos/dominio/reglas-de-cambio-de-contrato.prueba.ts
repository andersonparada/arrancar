import { describe, expect, it } from 'vitest';
import type { ContratoQueQuedara } from '../../core/contratos/parcelas.contratos.js';
import { ContratoConRentaDevengada } from './errores-de-renta-en-especie.js';
import { exigirRentaSinAfectar, type RentaVigenteDeContrato } from './reglas-de-cambio-de-contrato.js';

const renta = (cambios: Partial<RentaVigenteDeContrato> = {}): RentaVigenteDeContrato => ({
  mes: '2026-05-01',
  cantidad: '10',
  cicloId: 'c1',
  parcelasDelCiclo: ['p1'],
  unidad: 'quintal',
  unidadId: null,
  unidadBaseId: 'qq',
  delCierre: false,
  ...cambios,
});

const quedara = (cambios: Partial<ContratoQueQuedara> = {}): ContratoQueQuedara => ({
  clase: 'arrendamiento',
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  cantidadPorPeriodo: '10',
  fechaDeInicio: '2026-01-01',
  ultimoDia: '2026-12-31',
  nuevaUnidad: null,
  parcelaIds: ['p1', 'p2'],
  divisiones: [],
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

  it('el tope es por período de la periodicidad: un contrato anual no admite 100 en cada mes', () => {
    const anual = quedara({ periodicidad: 'anual', cantidadPorPeriodo: '100' });
    const dosMeses = [renta({ cantidad: '100' }), renta({ cantidad: '100', mes: '2026-06-01' })];

    expect(() => exigirRentaSinAfectar(dosMeses, anual)).toThrow(ContratoConRentaDevengada);
    expect(() => exigirRentaSinAfectar(dosMeses, quedara({ cantidadPorPeriodo: '100' }))).not.toThrow();
  });

  it('por cosecha no tiene tope por período', () => {
    const rentas = [renta({ cantidad: '20' }), renta({ cantidad: '20', mes: '2026-09-01' })];
    expect(() =>
      exigirRentaSinAfectar(rentas, quedara({ periodicidad: 'por_cosecha', cantidadPorPeriodo: '20' })),
    ).not.toThrow();
  });

  it('cambiar la periodicidad a una más larga puede dejar la renta sin sustento', () => {
    const rentas = [renta({ cantidad: '10' }), renta({ cantidad: '10', mes: '2026-06-01' })];
    expect(() => exigirRentaSinAfectar(rentas, quedara({ periodicidad: 'bimestral' }))).toThrow(
      ContratoConRentaDevengada,
    );
  });
});

describe('la unidad del contrato con renta devengada', () => {
  const unidades = new Map([
    ['qq', { nombre: 'Quintal', simbolo: 'qq' }],
    ['lb', { nombre: 'Libra', simbolo: 'lb' }],
  ]);
  const conUnidad = (nueva: { texto?: string | null; id?: string | null; confirmada?: boolean }) =>
    quedara({ nuevaUnidad: { texto: null, id: null, confirmada: false, ...nueva } });
  const revisar = (devengada: Partial<RentaVigenteDeContrato>, cambio: ContratoQueQuedara) => () =>
    exigirRentaSinAfectar([renta(devengada)], cambio, unidades);

  it('dos de Inventarios: la misma pasa y otra se rechaza, confirmada o no', () => {
    expect(revisar({ unidad: 'Quintal', unidadId: 'qq' }, conUnidad({ id: 'qq', texto: 'x' }))).not.toThrow();
    expect(revisar({ unidad: 'Quintal', unidadId: 'qq' }, conUnidad({ id: 'lb', confirmada: true }))).toThrow(
      'ya tiene renta devengada en Quintal',
    );
  });

  it('con solo texto pasa si coincide con el texto, el nombre o el símbolo; si no, pide confirmar', () => {
    expect(revisar({ unidad: 'quintal', unidadId: null }, conUnidad({ id: 'qq', texto: 'Quintal' }))).not.toThrow();
    expect(revisar({ unidad: 'QQ', unidadId: null }, conUnidad({ id: 'qq' }))).not.toThrow();
    expect(revisar({ unidad: 'Quintal', unidadId: 'qq' }, conUnidad({ texto: 'quintal' }))).not.toThrow();
    expect(revisar({ unidad: 'quintales' }, conUnidad({ texto: 'Quintal' }))).toThrow('Confirme que es la misma');
    expect(revisar({ unidad: 'quintales' }, conUnidad({ texto: 'Quintal', confirmada: true }))).not.toThrow();
  });

  it('en porcentaje se compara con la unidad base del artículo', () => {
    const enPorcentaje = quedara({
      formaDeRenta: 'especie_porcentaje',
      nuevaUnidad: { texto: null, id: null, confirmada: false },
    });

    expect(revisar({ unidad: 'Quintal', unidadId: 'qq', unidadBaseId: 'qq' }, enPorcentaje)).not.toThrow();
    expect(revisar({ unidad: 'Quintal', unidadId: 'qq', unidadBaseId: 'lb' }, enPorcentaje)).toThrow();
  });
});

describe('la renta que devengó el cierre de un ciclo', () => {
  const delCierre = [renta({ delCierre: true, unidadId: 'qq', unidad: 'Quintal' })];
  const aLibras = quedara({ nuevaUnidad: { id: 'lb', texto: 'Libra', confirmada: true } });

  it.each([
    ['anular', null],
    ['pasar a dinero', quedara({ formaDeRenta: 'dinero' })],
    ['quitar las parcelas del ciclo', quedara({ parcelaIds: ['p9'] })],
  ])('rechaza %s', (_nombre, cambio) => {
    expect(() => exigirRentaSinAfectar(delCierre, cambio)).toThrow(ContratoConRentaDevengada);
  });

  it('no cuenta para la vigencia ni para el tope del período', () => {
    expect(() => exigirRentaSinAfectar(delCierre, quedara({ ultimoDia: '2026-04-30' }))).not.toThrow();
    expect(() => exigirRentaSinAfectar(delCierre, quedara({ cantidadPorPeriodo: '1' }))).not.toThrow();
  });

  it('en otra unidad, dice que hay que reabrir el ciclo, aunque también haya devengos', () => {
    const conDevengo = [renta({ unidadId: 'qq', unidad: 'Quintal' }), ...delCierre];

    expect(() => exigirRentaSinAfectar(conDevengo, aLibras)).toThrow('devengada al cerrar un ciclo');
    expect(() => exigirRentaSinAfectar([conDevengo[0]!], aLibras)).toThrow('anule esa renta');
  });
});
