import { describe, expect, it } from 'vitest';
import { CuotasInvalidas } from './errores-de-cortes.js';
import {
  calcularCuadreDeTarjeta,
  compararConLibros,
  totalesDeLaEmpresa,
  totalesDeTarjetas,
  type PartidaParaElCuadre,
} from './cuadre-de-apertura.js';
import { hallazgosDeCierre, type CuentaParaLaRevision } from './hallazgos-de-cierre.js';
import {
  CompraEnCuotasSoloEnTarjeta,
  exigirParteAdmitida,
  ParteNoAdmitidaEnTarjeta,
  repartirCuotasPendientes,
} from './partes-en-tarjeta.js';
import { PARTES_DE_APERTURA } from './partes-de-apertura.js';

const partida = (cambios: Partial<PartidaParaElCuadre> & Pick<PartidaParaElCuadre, 'parte' | 'monto'>) =>
  ({ tipo: 'debito', anulada: false, ...cambios }) as PartidaParaElCuadre;

describe('las partes que admite una tarjeta', () => {
  it('rechaza cheques en circulación, posfechados y el saldo global', () => {
    for (const parte of ['cheque_en_circulacion', 'cheque_posfechado', 'saldo_global'] as const) {
      expect(() => exigirParteAdmitida(parte, true)).toThrow(ParteNoAdmitidaEnTarjeta);
    }
  });

  it('admite el saldo del emisor, consumos, pagos en tránsito, errores y compras en cuotas', () => {
    const admitidas = PARTES_DE_APERTURA.filter(
      (parte) => !['cheque_en_circulacion', 'cheque_posfechado', 'saldo_global'].includes(parte),
    );

    expect(admitidas).toHaveLength(5);
    for (const parte of admitidas) expect(() => exigirParteAdmitida(parte, true)).not.toThrow();
  });

  it('la compra en cuotas es solo de tarjetas; las demás partes siguen igual en las otras cuentas', () => {
    expect(() => exigirParteAdmitida('compra_en_cuotas', false)).toThrow(CompraEnCuotasSoloEnTarjeta);
    for (const parte of PARTES_DE_APERTURA.filter((p) => p !== 'compra_en_cuotas')) {
      expect(() => exigirParteAdmitida(parte, false)).not.toThrow();
    }
  });
});

describe('las cuotas pendientes al corte', () => {
  it('reparte en centavos y la última absorbe el redondeo', () => {
    expect(repartirCuotasPendientes(30000, 3)).toEqual([10000, 10000, 10000]);
    expect(repartirCuotasPendientes(100000, 3)).toEqual([33333, 33333, 33334]);
  });

  it('una sola cuota pendiente es válida y exige la cantidad entre 1 y 60', () => {
    expect(repartirCuotasPendientes(25000, 1)).toEqual([25000]);
    expect(() => repartirCuotasPendientes(25000, null)).toThrow(CuotasInvalidas);
    expect(() => repartirCuotasPendientes(25000, 61)).toThrow(CuotasInvalidas);
    expect(() => repartirCuotasPendientes(1, 3)).toThrow(CuotasInvalidas);
  });
});

describe('cuadre de una tarjeta: saldo por pagar en libros', () => {
  const partidas = [
    partida({ parte: 'saldo_del_banco', monto: '1000.00' }),
    partida({ parte: 'debito_en_transito', monto: '200.00' }),
    partida({ parte: 'compra_en_cuotas', monto: '300.00' }),
    partida({ parte: 'deposito_en_transito', monto: '50.00', tipo: 'credito' }),
    partida({ parte: 'error_del_banco', monto: '10.00', tipo: 'debito' }),
    partida({ parte: 'error_del_banco', monto: '4.00', tipo: 'credito' }),
  ];

  it('emisor + consumos + cuotas por facturar − pagos en tránsito ± errores', () => {
    expect(calcularCuadreDeTarjeta(partidas)).toEqual({
      saldoSegunEstadoDeCuenta: '1000.00',
      totalDepositosEnTransito: '50.00',
      totalChequesEnCirculacion: '0.00',
      totalDebitosEnTransito: '200.00',
      totalComprasEnCuotas: '300.00',
      totalErroresDelBanco: '6.00',
      saldoEnLibrosAlCorte: '1456.00',
      totalPosfechados: '0.00',
    });
  });

  it('un saldo a favor del emisor sale negativo y una partida anulada no pesa', () => {
    const cuadre = calcularCuadreDeTarjeta([
      partida({ parte: 'saldo_del_banco', monto: '80.00', tipo: 'credito' }),
      partida({ parte: 'debito_en_transito', monto: '500.00', anulada: true }),
    ]);

    expect(cuadre).toMatchObject({ saldoSegunEstadoDeCuenta: '-80.00', saldoEnLibrosAlCorte: '-80.00' });
  });

  it('sin saldo del emisor cargado no hay saldo según el estado de cuenta, y el cero no sale con signo', () => {
    const cuadre = calcularCuadreDeTarjeta([]);

    expect(cuadre.saldoSegunEstadoDeCuenta).toBeNull();
    expect(cuadre.saldoEnLibrosAlCorte).toBe('0.00');
    expect(cuadre.totalErroresDelBanco).toBe('0.00');
  });

  it('se compara con los libros anteriores como saldo por pagar', () => {
    const { saldoEnLibrosAlCorte } = calcularCuadreDeTarjeta(partidas);

    expect(compararConLibros(saldoEnLibrosAlCorte, '1456.00')).toEqual({ diferencia: '0.00', cuadra: true });
    expect(compararConLibros(saldoEnLibrosAlCorte, '1400.00')).toEqual({ diferencia: '56.00', cuadra: false });
  });
});

describe('las tarjetas no se compensan con Bancos ni con Sobregiros', () => {
  it('su total va aparte y suma solo lo que se debe; el saldo a favor sale en otra cifra, sin compensar', () => {
    expect(totalesDeTarjetas(['1456.00', '-80.00', '24.50'])).toEqual({
      totalTarjetas: '1480.50',
      totalTarjetasAFavor: '80.00',
    });
    expect(totalesDeTarjetas([])).toEqual({ totalTarjetas: '0.00', totalTarjetasAFavor: '0.00' });
    expect(totalesDeLaEmpresa(['100.00', '-20.00'])).toEqual({ totalBancos: '100.00', totalSobregiros: '20.00' });
  });

  it('el saldo por pagar de una tarjeta no es sobregiro ni da hallazgo', () => {
    const tarjeta: CuentaParaLaRevision = {
      cuentaBancariaId: 't1',
      cuentaNombre: 'Tarjeta',
      forma: 'con_partidas',
      saldoEnLibrosAlCorte: '-80.00',
      saldoSegunLibrosAnteriores: '-80.00',
      diferencia: '0.00',
      tieneEvidencia: true,
      esTarjeta: true,
    };

    expect(hallazgosDeCierre([tarjeta], false)).toEqual([]);
    expect(hallazgosDeCierre([{ ...tarjeta, esTarjeta: false }], false).map((h) => h.codigo)).toEqual([
      'sobregiro_sin_permiso',
    ]);
  });
});
