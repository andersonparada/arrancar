import { describe, expect, it } from 'vitest';
import { porQueNoSeAnula } from './por-que-no-se-anula';

describe('qué movimientos no se anulan desde Caja', () => {
  it('la devolución de una anulación y el pago de un cliente dicen por qué', () => {
    expect(porQueNoSeAnula({ tipo: 'devolucion' })).toBe(
      'Nació al anular una venta o un recibo, o al devolver mercadería: no se anula desde Caja.',
    );
    expect(porQueNoSeAnula({ tipo: 'abono_de_cartera' })).toContain('recibo entregado');
  });

  it('un gasto sí se anula', () => {
    expect(porQueNoSeAnula({ tipo: 'gasto' })).toBeNull();
  });
});
