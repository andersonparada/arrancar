import { describe, expect, it } from 'vitest';
import { fechaDelRecibo } from './boleta-de-pago.js';

describe('la fecha que imprime el recibo', () => {
  it('pagado, la del día en que se entregó, no la prevista', () => {
    expect(fechaDelRecibo({ pagadoEl: '2026-12-25' }, '2026-12-06')).toEqual({
      rotulo: 'Fecha de pago',
      fecha: '2026-12-25',
    });
  });

  it('sin pagar, la prevista y dicha como prevista', () => {
    expect(fechaDelRecibo({}, '2026-12-06')).toEqual({ rotulo: 'Pago previsto', fecha: '2026-12-06' });
  });
});
