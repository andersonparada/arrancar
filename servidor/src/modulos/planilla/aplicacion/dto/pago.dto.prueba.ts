import { describe, expect, it } from 'vitest';
import type { PagoDePlanilla } from '../../dominio/pagos/datos-de-pago.js';
import { proyectarPago } from './pago.dto.js';

describe('las personas de un pago (3F11)', () => {
  it('salen por nombre, cada una con su recibo', () => {
    const recibos = ['r', 'e', 'i'].map((id) => ({ reciboId: id, trabajadorId: id, montoCentavos: 100 }));
    const pago = { montoCentavos: 300, recibos } as unknown as PagoDePlanilla;
    const nombres = new Map([
      ['r', 'René'],
      ['e', 'Efraín'],
      ['i', 'Irma'],
    ]);

    const dto = proyectarPago(pago, { nombres, vista: { verMontos: true } as never });

    expect(dto.recibos.map((r) => [r.nombreDelTrabajador, r.reciboId])).toEqual([
      ['Efraín', 'e'],
      ['Irma', 'i'],
      ['René', 'r'],
    ]);
  });
});
