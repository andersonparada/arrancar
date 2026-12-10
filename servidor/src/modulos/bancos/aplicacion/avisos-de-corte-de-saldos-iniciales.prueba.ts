import { describe, expect, it } from 'vitest';
import { avisosDeLaCuenta } from './armado-de-saldos-iniciales.js';
import type { SaldoInicialResumenDto } from './dto/saldo-inicial.dto.js';

const resumen = (cambios: Partial<SaldoInicialResumenDto>) =>
  ({
    esTarjeta: false,
    forma: 'estado_de_cuenta',
    saldoEnLibrosAlCorte: '100.00',
    saldoSegunLibrosAnteriores: null,
    cuadra: true,
    moneda: 'USD',
    fechaDeCorte: '2026-12-14',
    ...cambios,
  }) as SaldoInicialResumenDto;

describe('aviso de corte que no es fin de mes en el saldo inicial de una cuenta (U-9)', () => {
  it('una cuenta en dólares con corte a mitad de mes lo avisa sin bloquear', () => {
    const avisos = avisosDeLaCuenta(resumen({}), true);

    expect(avisos).toEqual([
      { codigo: 'corte_no_es_fin_de_mes', mensaje: expect.stringContaining('El corte no es fin de mes') },
    ]);
  });

  it('con corte en fin de mes, o en quetzales, no avisa', () => {
    expect(avisosDeLaCuenta(resumen({ fechaDeCorte: '2026-12-31' }), true)).toEqual([]);
    expect(avisosDeLaCuenta(resumen({ moneda: 'GTQ' }), true)).toEqual([]);
  });
});
