import { describe, expect, it } from 'vitest';
import { ResponderSaldosDeAuxiliaresDeBancos } from './responder-saldos-de-auxiliares.js';

const consultas = {
  hasta: async (fecha: string) =>
    fecha === '2026-12-31'
      ? [
          { cuentaBancariaId: 'c-1', nombre: 'Monetaria', saldoCentavos: 150_000 },
          { cuentaBancariaId: 'c-2', nombre: 'Ahorro', saldoCentavos: 0 },
          { cuentaBancariaId: 'c-3', nombre: 'Sobregirada', saldoCentavos: -2_550 },
        ]
      : [],
};

describe('responder saldos de auxiliares de Bancos', () => {
  const responder = new ResponderSaldosDeAuxiliaresDeBancos(consultas);

  it('da una línea de cuenta_bancaria por cuenta con saldo, con el signo del saldo', async () => {
    const respuesta = await responder.ejecutar({ fecha: '2026-12-31' });
    expect(respuesta.nombreDelModulo).toBe('Bancos');
    expect(respuesta.lineas).toEqual([
      { rol: 'cuenta_bancaria', llave: 'c-1', terceroId: null, montoCentavos: 150_000, etiqueta: 'Monetaria' },
      { rol: 'cuenta_bancaria', llave: 'c-3', terceroId: null, montoCentavos: -2_550, etiqueta: 'Sobregirada' },
    ]);
    expect(respuesta.pendientes).toEqual([]);
  });

  it('sin saldos no trae líneas', async () => {
    expect((await responder.ejecutar({ fecha: '2026-01-31' })).lineas).toEqual([]);
  });
});
