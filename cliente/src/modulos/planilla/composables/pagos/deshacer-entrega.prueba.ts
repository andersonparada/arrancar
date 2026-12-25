import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Pago, ReciboDelPago } from '../../servicios/pagos.tipos';
import { deshacerCerrado, preguntaDeDeshacer, problemasDeDeshacer, recibosPorDeshacer } from './deshacer-entrega';

beforeEach(() => setActivePinia(createPinia()));

const recibo = (datos: Partial<ReciboDelPago> = {}): ReciboDelPago => ({
  reciboId: 'r1',
  trabajadorId: 't1',
  nombreDelTrabajador: 'Juan',
  monto: '100.00',
  vigente: true,
  entregadoEn: '2026-12-02T10:00:00Z',
  entregadoPor: 'u1',
  constancia: 'firma',
  ...datos,
});
const pago = (datos: Partial<Pago> = {}) =>
  ({ estado: 'vigente', forma: 'efectivo_sin_banco', recibos: [recibo()], ...datos }) as Pago;

describe('recibosPorDeshacer', () => {
  it('ofrece los entregados del efectivo sin banco y, con retiro, solo si sigue abierto', () => {
    expect(recibosPorDeshacer(pago(), false)).toHaveLength(1);
    expect(recibosPorDeshacer(pago({ forma: 'efectivo' }), true)).toHaveLength(1);
    expect(recibosPorDeshacer(pago({ forma: 'efectivo' }), false)).toEqual([]);
  });

  it('no ofrece transferencias, pagos anulados, recibos retirados ni los que faltan por entregar', () => {
    expect(recibosPorDeshacer(pago({ forma: 'transferencia' }), true)).toEqual([]);
    expect(recibosPorDeshacer(pago({ estado: 'anulado' }), true)).toEqual([]);
    const recibos = [recibo({ vigente: false }), recibo({ entregadoEn: null })];
    expect(recibosPorDeshacer(pago({ recibos }), true)).toEqual([]);
  });
});

describe('la ventana de deshacer', () => {
  it('pregunta por la persona y el monto, y sin montos no inventa una cifra', () => {
    expect(preguntaDeDeshacer({ nombre: 'Ana', monto: '50.00' })).toContain('¿Seguro que Ana no recibió estos Q');
    expect(preguntaDeDeshacer({ nombre: 'Ana', monto: null })).toContain('no recibió este dinero');
  });

  it('pide un motivo de 10 a 300 letras', () => {
    expect(problemasDeDeshacer({ ...deshacerCerrado(), motivo: 'corto' }).motivo).toBeDefined();
    expect(problemasDeDeshacer({ ...deshacerCerrado(), motivo: 'La persona no llegó' })).toEqual({});
  });
});
