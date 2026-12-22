import { describe, expect, it } from 'vitest';
import { deterioroPosible, type BaseDelDeterioro } from './deterioro-posible.js';

const base = (cambios: Partial<BaseDelDeterioro>): BaseDelDeterioro => ({
  gastado: '0.00',
  perdidas: '0.00',
  trasladado: '0.00',
  cerrado: false,
  presupuestoTotal: '0.00',
  presupuestoPosterior: '0.00',
  valorNeto: '0.00',
  ...cambios,
});

describe('deterioro posible (casos de finca)', () => {
  it('milpa con ganancia: no hay deterioro', () => {
    const milpa = base({
      gastado: '12000.00',
      presupuestoTotal: '15000.00',
      presupuestoPosterior: '3000.00',
      valorNeto: '45000.00',
    });

    expect(deterioroPosible(milpa)).toEqual({
      monto: '0.00',
      soloGastado: false,
      sinValorNeto: false,
      trasladado: false,
      cerrado: false,
    });
  });

  it('tabaco con granizo: gastado y por gastar pasan 50,000 del valor neto que queda', () => {
    const tabaco = base({
      gastado: '120000.00',
      presupuestoTotal: '150000.00',
      presupuestoPosterior: '20000.00',
      valorNeto: '100000.00',
    });

    // 120,000 gastado + 30,000 por gastar (150,000 − 120,000) contra 100,000.
    expect(deterioroPosible(tabaco).monto).toBe('50000.00');
  });

  it('lo por gastar es lo mayor entre el presupuesto sin gastar y el de los meses posteriores', () => {
    const adelantado = base({
      gastado: '90000.00',
      presupuestoTotal: '100000.00',
      presupuestoPosterior: '40000.00',
      valorNeto: '100000.00',
    });

    // 90,000 + max(10,000; 40,000) = 130,000 contra 100,000.
    expect(deterioroPosible(adelantado).monto).toBe('30000.00');
  });

  it('papaya con cosechas escalonadas: el costo bruto contra la producción total, sin aviso falso', () => {
    const papaya = base({
      gastado: '80000.00',
      presupuestoTotal: '120000.00',
      presupuestoPosterior: '40000.00',
      valorNeto: '150000.00',
    });

    expect(deterioroPosible(papaya).monto).toBe('0.00');
  });

  it('sin presupuesto compara solo lo gastado: 10,000 de más', () => {
    const chica = base({ gastado: '60000.00', valorNeto: '50000.00' });

    expect(deterioroPosible(chica)).toEqual({
      monto: '10000.00',
      soloGastado: true,
      sinValorNeto: false,
      trasladado: false,
      cerrado: false,
    });
  });

  it('sin presupuesto y con lo gastado por debajo del valor neto no hay deterioro', () => {
    expect(deterioroPosible(base({ gastado: '30000.00', valorNeto: '50000.00' })).monto).toBe('0.00');
  });

  it('sin producción esperada o sin precio sale vacío y lo avisa', () => {
    const sinNeto = deterioroPosible(base({ gastado: '30000.00', presupuestoTotal: '40000.00', valorNeto: null }));

    expect(sinNeto).toEqual({ monto: null, soloGastado: false, sinValorNeto: true, trasladado: false, cerrado: false });
  });

  it('calcula en centavos enteros, sin errores de coma flotante', () => {
    const centavos = base({ gastado: '0.30', presupuestoTotal: '0.30', valorNeto: '0.10' });

    expect(deterioroPosible(centavos).monto).toBe('0.20');
  });
});

describe('deterioro posible con pérdidas y traslados', () => {
  const granizo = { gastado: '100000.00', presupuestoTotal: '160000.00', valorNeto: '90000.00' };

  it('tabaco con granizo: la pérdida sale de la base y el pendiente sigue contra el gastado bruto', () => {
    // (100,000 − 40,000) + (160,000 − 100,000) − 90,000.
    expect(deterioroPosible(base({ ...granizo, perdidas: '40000.00' })).monto).toBe('30000.00');
    expect(deterioroPosible(base(granizo)).monto).toBe('70000.00');
  });

  it('sin presupuesto compara el costo menos la pérdida', () => {
    const chica = base({ gastado: '60000.00', perdidas: '5000.00', valorNeto: '50000.00' });

    expect(deterioroPosible(chica)).toMatchObject({ monto: '5000.00', soloGastado: true });
  });

  it('con pérdida total nunca sale negativo', () => {
    const perdida = base({ gastado: '60000.00', perdidas: '60000.00', valorNeto: '50000.00' });

    expect(deterioroPosible(perdida).monto).toBe('0.00');
  });

  it('lo trasladado a Activos fijos no muestra monto', () => {
    const formacion = base({ gastado: '60000.00', trasladado: '60000.00', valorNeto: '1000.00' });

    expect(deterioroPosible(formacion)).toMatchObject({ monto: null, trasladado: true, sinValorNeto: false });
  });
});

describe('deterioro posible de un ciclo cerrado', () => {
  const cerrado = { gastado: '80000.00', presupuestoTotal: '100000.00', valorNeto: '90000.00' };
  const soloCerrado = { monto: null, soloGastado: false, sinValorNeto: false, trasladado: false, cerrado: true };

  it('sale vacío, no 0.00: ya no queda nada por gastar', () => {
    expect(deterioroPosible(base(cerrado)).monto).toBe('10000.00');
    expect(deterioroPosible(base({ ...cerrado, cerrado: true }))).toEqual(soloCerrado);
  });

  it('sin presupuesto, sin precio o con pérdidas solo dice que está cerrado', () => {
    const sinNada = base({ gastado: '80000.00', perdidas: '80000.00', valorNeto: null, cerrado: true });

    expect(deterioroPosible(sinNada)).toEqual(soloCerrado);
  });

  it('trasladado y cerrado solo dice que está trasladado', () => {
    const formacion = base({ gastado: '60000.00', trasladado: '60000.00', cerrado: true });

    expect(deterioroPosible(formacion)).toMatchObject({ trasladado: true, cerrado: false, monto: null });
  });
});
