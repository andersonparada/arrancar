import { describe, expect, it } from 'vitest';
import { anulacionDePagoCerrada, datosDeAnulacionDePago, problemasDeAnulacionDePago } from './anulacion-de-pago';

describe('anulación de pago', () => {
  it('el motivo lleva de 10 a 300 letras', () => {
    expect(problemasDeAnulacionDePago(anulacionDePagoCerrada())).toHaveProperty('motivo');
    expect(problemasDeAnulacionDePago({ ...anulacionDePagoCerrada(), motivo: 'corto' })).toHaveProperty('motivo');
    expect(problemasDeAnulacionDePago({ ...anulacionDePagoCerrada(), motivo: 'x'.repeat(301) })).toHaveProperty(
      'motivo',
    );
    expect(problemasDeAnulacionDePago({ ...anulacionDePagoCerrada(), motivo: 'Se pagó a otra persona' })).toEqual({});
  });

  it('la fecha solo se manda si se escribió', () => {
    expect(datosDeAnulacionDePago({ abierta: true, motivo: ' Pagó mal ', fecha: '' })).toEqual({ motivo: 'Pagó mal' });
    expect(datosDeAnulacionDePago({ abierta: true, motivo: 'Pagó mal', fecha: '2026-12-01' }).fecha).toBe('2026-12-01');
  });
});
