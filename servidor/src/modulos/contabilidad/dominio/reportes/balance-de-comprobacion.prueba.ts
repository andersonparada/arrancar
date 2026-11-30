import { describe, expect, it } from 'vitest';
import { cuentaDeReporte } from '../../pruebas/dobles-de-reportes.js';
import {
  armarBalanceDeComprobacion,
  type CuentaDelBalance,
  type MovimientoDeCuenta,
} from './balance-de-comprobacion.js';

const cuenta = (id: string, codigo: string, cambios: Partial<CuentaDelBalance> = {}) =>
  cuentaDeReporte(id, codigo, { nivel: codigo.split('.').length, ...cambios });

const CUENTAS = [
  cuenta('activo', '1', { esDeDetalle: false }),
  cuenta('caja', '1.1', { padreId: 'activo' }),
  cuenta('banco', '1.10', { padreId: 'activo' }),
  cuenta('ingresos', '4', { esDeDetalle: false }),
  cuenta('ventas', '4.1', { padreId: 'ingresos' }),
];

const movimiento = (cuentaId: string, valores: Partial<MovimientoDeCuenta>): MovimientoDeCuenta => ({
  cuentaId,
  inicialCentavos: 0,
  debeCentavos: 0,
  haberCentavos: 0,
  ...valores,
});

const MOVIMIENTOS = [
  movimiento('caja', { inicialCentavos: 50000, debeCentavos: 20000 }),
  movimiento('banco', { debeCentavos: 5000, haberCentavos: 10000, inicialCentavos: -50000 }),
  movimiento('ventas', { haberCentavos: 15000 }),
];

describe('armarBalanceDeComprobacion', () => {
  it('sube lo de las cuentas de detalle a las de arriba y ordena por código con números naturales', () => {
    const balance = armarBalanceDeComprobacion({ cuentas: CUENTAS, movimientos: MOVIMIENTOS });

    expect(balance.filas.map(({ cuenta: { codigo } }) => codigo)).toEqual(['1', '1.1', '1.10', '4', '4.1']);
    const activo = balance.filas[0]!;
    expect(activo).toMatchObject({
      inicialCentavos: 0,
      debeCentavos: 25000,
      haberCentavos: 10000,
      finalCentavos: 15000,
    });
  });

  it('los totales suman solo las cuentas de detalle y cuadran si el Debe iguala al Haber', () => {
    const balance = armarBalanceDeComprobacion({ cuentas: CUENTAS, movimientos: MOVIMIENTOS });

    expect(balance.totales).toEqual({
      inicialCentavos: 0,
      debeCentavos: 25000,
      haberCentavos: 25000,
      finalCentavos: 0,
      saldoInicialEnColumnas: { deudorCentavos: 50000, acreedorCentavos: 50000 },
      saldoFinalEnColumnas: { deudorCentavos: 70000, acreedorCentavos: 70000 },
    });
    expect(balance.cuadra).toBe(true);
  });

  it('avisa que no cuadra cuando el Debe y el Haber difieren', () => {
    const balance = armarBalanceDeComprobacion({
      cuentas: CUENTAS,
      movimientos: [...MOVIMIENTOS, movimiento('caja', { debeCentavos: 1 })],
    });

    expect(balance.cuadra).toBe(false);
  });

  it('con un nivel solo muestra hasta él, pero los totales no cambian', () => {
    const balance = armarBalanceDeComprobacion({ cuentas: CUENTAS, movimientos: MOVIMIENTOS, nivel: 1 });

    expect(balance.filas.map(({ cuenta: { codigo } }) => codigo)).toEqual(['1', '4']);
    expect(balance.totales.debeCentavos).toBe(25000);
  });

  it('deja fuera las cuentas sin saldo ni movimiento', () => {
    const balance = armarBalanceDeComprobacion({ cuentas: CUENTAS, movimientos: [movimiento('caja', {})] });

    expect(balance.filas).toEqual([]);
    expect(balance.cuadra).toBe(true);
  });
});
