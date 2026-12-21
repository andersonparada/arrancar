import { describe, expect, it } from 'vitest';
import { corteDeLoDebido, type DatosDelCorte } from './corte-de-lo-debido.js';

const base: DatosDelCorte = {
  fechaDelPago: '2026-05-31',
  finDelPeriodo: '2026-11-30',
  finDeLaRelacion: null,
  tolerarUltimoMes: true,
};

describe('corteDeLoDebido', () => {
  it('con el período abierto se corta en la fecha del pago', () => {
    expect(corteDeLoDebido(base)).toEqual({ fecha: '2026-05-31', abierto: true });
  });

  it('un pago después del cierre compara con el período completo', () => {
    expect(corteDeLoDebido({ ...base, fechaDelPago: '2026-12-10' })).toEqual({ fecha: '2026-11-30', abierto: false });
  });

  it('si la relación terminó antes, se corta donde terminó y el período cuenta como cerrado', () => {
    const corte = corteDeLoDebido({ ...base, fechaDelPago: '2026-07-01', finDeLaRelacion: '2026-05-31' });

    expect(corte).toEqual({ fecha: '2026-05-31', abierto: false });
  });

  it('un pago antes de terminar la relación se corta en la fecha del pago', () => {
    const corte = corteDeLoDebido({ ...base, fechaDelPago: '2026-03-15', finDeLaRelacion: '2026-05-31' });

    expect(corte).toEqual({ fecha: '2026-03-15', abierto: true });
  });

  it('en el último mes del período se compara con el período completo si se tolera', () => {
    expect(corteDeLoDebido({ ...base, fechaDelPago: '2026-11-05' })).toEqual({ fecha: '2026-11-30', abierto: false });
  });

  it('sin tolerancia, el último mes también se corta en la fecha del pago', () => {
    const corte = corteDeLoDebido({ ...base, fechaDelPago: '2026-11-05', tolerarUltimoMes: false });

    expect(corte).toEqual({ fecha: '2026-11-05', abierto: true });
  });

  it('el último mes del Bono 14 es junio', () => {
    const corte = corteDeLoDebido({ ...base, finDelPeriodo: '2026-06-30', fechaDelPago: '2026-06-20' });

    expect(corte).toEqual({ fecha: '2026-06-30', abierto: false });
  });
});
