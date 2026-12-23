import { describe, expect, it } from 'vitest';
import { claseSugerida, claseUnicaDeRecibo, fotoDeSaldos, repartirPorClase } from './clases-de-recibo.js';
import { datosDelMedioDeCaja, medioDeCobroDe, type MedioDeCajaParaCobrar } from './medios-de-caja.js';

const cargos = new Map([
  ['fiscal', { documento: { origen: 'libro_de_ventas' as const } }],
  ['control', { documento: { origen: 'venta_de_control' as const } }],
]);
const linea = (cargoId: string, montoCentavos: number) => ({ cargoId, montoCentavos });

describe('recibos de un pago (§6.3)', () => {
  it('un pago de las dos clases sale en dos recibos que suman lo pagado, el de cobro primero', () => {
    const partes = repartirPorClase({
      montoCentavos: 5000,
      lineas: [linea('control', 2000), linea('fiscal', 3000)],
      cargos,
      claseDelSaldo: undefined,
    });
    expect(partes).toEqual([
      { clase: 'cobro', montoCentavos: 3000, lineas: [linea('fiscal', 3000)] },
      { clase: 'pago_de_control', montoCentavos: 2000, lineas: [linea('control', 2000)] },
    ]);
  });

  it('lo que sobra queda en la única clase abonada o en la que se indique', () => {
    const base = { montoCentavos: 3000, lineas: [linea('control', 2000)], cargos };
    expect(repartirPorClase({ ...base, claseDelSaldo: undefined })).toMatchObject([
      { clase: 'pago_de_control', montoCentavos: 3000 },
    ]);
    expect(repartirPorClase({ ...base, claseDelSaldo: 'cobro' })).toMatchObject([
      { clase: 'cobro', montoCentavos: 1000, lineas: [] },
      { clase: 'pago_de_control', montoCentavos: 2000 },
    ]);
  });

  it('un anticipo, o un sobrante de dos clases, exige decir en qué recibo queda', () => {
    const anticipo = { montoCentavos: 100, lineas: [], cargos, claseDelSaldo: undefined };
    expect(() => repartirPorClase(anticipo)).toThrow('anticipo');
    const conSobrante = { ...anticipo, lineas: [linea('control', 10), linea('fiscal', 10)] };
    expect(() => repartirPorClase(conSobrante)).toThrow('anticipo');
  });

  it('un cobro de oficina es de una sola clase', () => {
    expect(() => claseUnicaDeRecibo([])).toThrow('lo que sobra');
    expect(claseUnicaDeRecibo([], 'pago_de_control')).toBe('pago_de_control');
    expect(claseUnicaDeRecibo([{ origen: 'saldo_inicial' }], 'pago_de_control')).toBe('cobro');
    expect(claseUnicaDeRecibo([{ origen: 'venta_de_control' }])).toBe('pago_de_control');
    expect(() => claseUnicaDeRecibo([{ origen: 'venta_de_control' }, { origen: 'saldo_inicial' }])).toThrow(
      'por separado',
    );
  });

  it('la foto de saldos baja con lo abonado', () => {
    expect(fotoDeSaldos(1000, [linea('x', 300)])).toEqual({ saldoAnteriorCentavos: 1000, saldoNuevoCentavos: 700 });
  });
});

const medio = (cambios: Partial<MedioDeCajaParaCobrar> = {}): MedioDeCajaParaCobrar => ({
  id: 'm',
  nombre: 'Vale',
  claveDeSistema: null,
  esEfectivo: false,
  pideReferencia: false,
  activo: true,
  ...cambios,
});

describe('medio de un pago en caja', () => {
  it('usa la clave de sistema; un medio propio solo si es efectivo', () => {
    expect(medioDeCobroDe(medio({ claveDeSistema: 'cheque' }))).toBe('cheque');
    expect(medioDeCobroDe(medio({ esEfectivo: true }))).toBe('efectivo');
    expect(() => datosDelMedioDeCaja(medio(), {})).toThrow('No se puede cobrar');
    expect(() => datosDelMedioDeCaja(medio({ activo: false }), {})).toThrow('inactivo');
  });

  it('el cheque pide número y banco, y el banco solo se guarda en cheques', () => {
    const cheque = medio({ claveDeSistema: 'cheque' });
    expect(() => datosDelMedioDeCaja(cheque, {})).toThrow('referencia');
    expect(() => datosDelMedioDeCaja(cheque, { referencia: '12' })).toThrow('banco');
    expect(
      datosDelMedioDeCaja(medio({ claveDeSistema: 'efectivo' }), { referencia: ' ', bancoDelCheque: 'X' }),
    ).toEqual({ medio: 'efectivo', referencia: null, bancoDelCheque: null });
  });
});

describe('clase propuesta para un anticipo (§24.8-I)', () => {
  it('viene marcada solo si las formas activas son todas de una clase', () => {
    expect(claseSugerida(['control', 'control'])).toBe('pago_de_control');
    expect(claseSugerida(['formal'])).toBe('cobro');
    expect(claseSugerida(['formal', 'control'])).toBeNull();
    expect(claseSugerida([])).toBeNull();
  });
});
