import { describe, expect, it } from 'vitest';
import { tieneRecibo, tituloDelCobro } from '../cobros/lista-de-cobros';
import { motivoDeNoAnular, sePuedeAnular } from '../saldos/reglas-de-saldos';

const base = { estado: 'vigente' as const, depositoDeEfectivoId: null, devuelto: '0.00' };

describe('los cobros de la carga inicial', () => {
  it('no tienen recibo y se titulan por lo que son', () => {
    const apertura = { numero: 4, numeroImpreso: null, forma: 'cuenta_de_apertura' as const };
    expect(tieneRecibo(apertura)).toBe(false);
    expect(tituloDelCobro(apertura)).toBe('Cuenta de apertura 4');
    expect(tituloDelCobro({ ...apertura, forma: 'saldo_inicial' })).toBe('Saldo a favor inicial 4');
    expect(tituloDelCobro({ ...apertura, forma: 'deposito' })).toBe('Recibo 4');
  });

  it('la cuenta de apertura se anula; el saldo a favor inicial se quita en Saldos iniciales', () => {
    expect(sePuedeAnular({ ...base, forma: 'cuenta_de_apertura' })).toBe(true);
    expect(motivoDeNoAnular({ ...base, forma: 'saldo_inicial' })).toContain('Saldos iniciales');
  });
});
