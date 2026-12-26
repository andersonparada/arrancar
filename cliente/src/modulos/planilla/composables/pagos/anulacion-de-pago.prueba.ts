import { describe, expect, it } from 'vitest';
import { anulacionDePagoCerrada, datosDeAnulacionDePago, problemasDeAnulacionDePago } from './anulacion-de-pago';

const HOY = '2026-12-26';
const problemas = (cambios: { motivo?: string; fecha?: string } = {}) =>
  problemasDeAnulacionDePago({ ...anulacionDePagoCerrada(), ...cambios }, HOY);

describe('anulación de pago', () => {
  it('el motivo lleva de 10 a 300 letras', () => {
    expect(problemas()).toHaveProperty('motivo');
    expect(problemas({ motivo: 'corto' })).toHaveProperty('motivo');
    expect(problemas({ motivo: 'x'.repeat(301) })).toHaveProperty('motivo');
    expect(problemas({ motivo: 'Se pagó a otra persona' })).toEqual({});
  });

  it('una fecha futura se explica antes de enviar', () => {
    expect(problemas({ motivo: 'Se pagó a otra persona', fecha: '2027-03-01' }).fecha).toContain('fecha futura');
    expect(problemas({ motivo: 'Se pagó a otra persona', fecha: HOY })).toEqual({});
  });

  it('la fecha solo se manda si se escribió', () => {
    expect(datosDeAnulacionDePago({ abierta: true, motivo: ' Pagó mal ', fecha: '' })).toEqual({ motivo: 'Pagó mal' });
    expect(datosDeAnulacionDePago({ abierta: true, motivo: 'Pagó mal', fecha: '2026-12-01' }).fecha).toBe('2026-12-01');
  });
});
