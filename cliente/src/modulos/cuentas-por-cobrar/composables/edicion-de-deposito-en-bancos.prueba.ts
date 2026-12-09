import { describe, expect, it, vi } from 'vitest';
import type { NotaDeBancosCandidata } from '../servicios/tipos-de-caja';

vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearFecha: (fecha: string) => fecha,
  formatearMonto: (monto: string) => `Q ${monto}`,
}));

import {
  edicionInicialDeDepositoEnBancos,
  erroresDelDepositoEnBancos,
  opcionesDeNotas,
  solicitudDelDepositoEnBancos,
} from './edicion-de-deposito-en-bancos';

describe('confirmar un depósito con Bancos', () => {
  it('con la cuenta nueva exige la cuenta y manda solo lo escrito', () => {
    const edicion = edicionInicialDeDepositoEnBancos();
    expect(erroresDelDepositoEnBancos(edicion)).toEqual({ cuentaBancariaId: expect.any(String) });

    edicion.cuentaBancariaId = 'c1';
    edicion.referencia = '  Boleta 12 ';
    expect(erroresDelDepositoEnBancos(edicion)).toEqual({});
    expect(solicitudDelDepositoEnBancos(edicion)).toEqual({ cuentaBancariaId: 'c1', referencia: 'Boleta 12' });
  });

  it('con una nota existente exige la nota y no manda la cuenta ni la fecha', () => {
    const edicion = { ...edicionInicialDeDepositoEnBancos(), modo: 'existente' as const, cuentaBancariaId: 'c1' };
    expect(erroresDelDepositoEnBancos(edicion)).toEqual({ movimientoDeBancoId: expect.any(String) });

    edicion.movimientoDeBancoId = 'n1';
    expect(erroresDelDepositoEnBancos(edicion)).toEqual({});
    expect(solicitudDelDepositoEnBancos(edicion)).toEqual({ movimientoDeBancoId: 'n1' });
  });

  it('las notas candidatas se ofrecen con su fecha, cuenta, monto y referencia', () => {
    const nota: NotaDeBancosCandidata = {
      id: 'n1',
      fecha: '2026-12-01',
      cuentaBancaria: 'Monetaria',
      referencia: 'Boleta 9',
      beneficiario: null,
      monto: '40.00',
    };

    const opciones = opcionesDeNotas([nota]);

    expect(opciones[0]).toMatchObject({ valor: null });
    expect(opciones[1]).toEqual({ valor: 'n1', texto: '2026-12-01 · Monetaria · Q 40.00 · Boleta 9' });
  });
});
