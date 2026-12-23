import { describe, expect, it } from 'vitest';
import { consecuenciasDeAnularElPago } from './consecuencias-de-anular';

describe('consecuencias de anular un pago', () => {
  it('nombra el movimiento del banco solo si el pago lo movió', () => {
    expect(consecuenciasDeAnularElPago('transferencia').join(' ')).toContain('movimiento en el banco');
    expect(consecuenciasDeAnularElPago('efectivo_sin_banco').join(' ')).not.toContain('banco');
    expect(consecuenciasDeAnularElPago('efectivo').join(' ')).not.toContain('banco');
  });

  it('las firmas solo se mencionan si se entregó efectivo', () => {
    expect(consecuenciasDeAnularElPago('cheque').join(' ')).not.toContain('huellas');
    expect(consecuenciasDeAnularElPago('efectivo').join(' ')).toContain('huellas');
  });
});
