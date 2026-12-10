import { describe, expect, it } from 'vitest';
import { CuentaDeLoPagado } from './ya-pagado.js';

describe('cuenta de lo ya pagado', () => {
  it('resta lo pagado de la semana sin bajar de cero y no lo resta dos veces', () => {
    const cuenta = new CuentaDeLoPagado(new Map([['2026-03-02', 1_000]]));
    expect(cuenta.diferencia('2026-03-02', 700).monto).toBe(0);
    expect(cuenta.diferencia('2026-03-02', 700).monto).toBe(400);
    expect(cuenta.diferencia('2026-03-02', 700).monto).toBe(700);
  });

  it('«ya había pago» sale de lo pagado originalmente, aunque un asueto anterior lo haya consumido (PL-6)', () => {
    const cuenta = new CuentaDeLoPagado(new Map([['2026-03-02', 500]]));
    expect(cuenta.diferencia('2026-03-02', 500).yaHabiaPago).toBe(true);
    expect(cuenta.diferencia('2026-03-02', 500).yaHabiaPago).toBe(true);
    expect(cuenta.diferencia('2026-03-09', 500).yaHabiaPago).toBe(false);
  });
});
