import { describe, expect, it } from 'vitest';
import type { PagoPorAnular } from './anulacion-de-venta.js';
import {
  accionDeLaDevolucion,
  diceQueNoSeCobro,
  revisarDevolucion,
  type ParteDeDevolucion,
} from './devolucion-de-venta-directa.js';

const pago = (id: string, cambios: Partial<PagoPorAnular> = {}): PagoPorAnular => ({
  id,
  medioId: 'm',
  medio: 'Efectivo',
  esEfectivo: true,
  esCheque: false,
  montoCentavos: 10_000,
  dia: '2026-12-01',
  estadoDelTurno: null,
  ...cambios,
});

const cheque = pago('c', { esEfectivo: false, esCheque: true, medio: 'Cheque' });
const revisar = (partes: ParteDeDevolucion[], conBancos = false, recibio: string | null = 'Don Chepe') =>
  revisarDevolucion([pago('e'), cheque], { recibio, partes }, conBancos);

const e = (devueltoCon: ParteDeDevolucion['devueltoCon'], referencia?: string) => ({
  pagoId: 'e',
  devueltoCon,
  referencia,
});
const c = (devueltoCon: ParteDeDevolucion['devueltoCon']) => ({ pagoId: 'c', devueltoCon });

describe('con qué se regresó el dinero de una venta sin caja', () => {
  it('pide una respuesta por cada pago y quién lo recibió', () => {
    expect(() => revisar([e('efectivo')])).toThrow('cada pago');
    expect(() => revisar([e('efectivo'), e('efectivo')])).toThrow('cada pago');
    expect(() => revisar([e('efectivo'), c('mismo_cheque')], false, ' ')).toThrow('quién recibió');
  });

  it('si no se cobró nada, no pide quién recibió', () => {
    const revisada = revisar([e('no_se_cobro'), c('no_se_cobro')], false, null);

    expect(revisada.recibio).toBeNull();
    expect(diceQueNoSeCobro(revisada)).toBe(true);
    expect(accionDeLaDevolucion(revisada)).toBe('anular_venta');
  });

  it('«su mismo cheque» solo vale para un cheque', () => {
    expect(() => revisar([e('mismo_cheque'), c('mismo_cheque')])).toThrow('cheque');
  });

  it('otro medio exige referencia, pide la otra autorización y no hay con Bancos', () => {
    expect(() => revisar([e('transferencia'), c('mismo_cheque')])).toThrow('referencia');
    const revisada = revisar([e('transferencia', 'T-1'), c('mismo_cheque')]);
    expect(revisada.partes[0]).toMatchObject({ devueltoCon: 'transferencia', referencia: 'T-1' });
    expect(accionDeLaDevolucion(revisada)).toBe('devolver_otro_medio');
    expect(() => revisar([e('transferencia', 'T-1'), c('mismo_cheque')], true)).toThrow('devuelto por el banco');
  });
});
