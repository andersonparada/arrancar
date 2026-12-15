import { describe, expect, it } from 'vitest';
import type { Pago, Retiro } from '../../servicios/pagos.tipos';
import { accionesDelPago, accionesDelRetiro, type PermisosDePagos } from './acciones-de-pago';

const todos: PermisosDePagos = { pagar: true, anular: true, verMontos: true, verCuentas: true };

describe('accionesDelPago', () => {
  it('anular solo en un pago vigente y con permiso', () => {
    expect(accionesDelPago({ estado: 'vigente', forma: 'cheque' } as Pago, todos).anular).toBe(true);
    expect(accionesDelPago({ estado: 'anulado', forma: 'cheque' } as Pago, todos).anular).toBe(false);
    expect(accionesDelPago({ estado: 'vigente', forma: 'cheque' } as Pago, { ...todos, anular: false }).anular).toBe(
      false,
    );
  });

  it('el archivo de la banca es de una transferencia vigente y exige ver cuentas y montos', () => {
    const transferencia = { estado: 'vigente', forma: 'transferencia' } as Pago;
    expect(accionesDelPago(transferencia, todos).archivoDeBanca).toBe(true);
    expect(accionesDelPago(transferencia, { ...todos, verCuentas: false }).archivoDeBanca).toBe(false);
    expect(accionesDelPago(transferencia, { ...todos, verMontos: false }).archivoDeBanca).toBe(false);
    expect(accionesDelPago({ estado: 'vigente', forma: 'cheque' } as Pago, todos).archivoDeBanca).toBe(false);
  });
});

describe('accionesDelRetiro', () => {
  it('un retiro abierto se reparte, se liquida y se anula según el permiso', () => {
    const abierto = { estado: 'abierto', disponible: '10.00' } as Retiro;
    expect(accionesDelRetiro(abierto, todos)).toEqual({ repartir: true, liquidar: true, anular: true });
    expect(accionesDelRetiro(abierto, { ...todos, pagar: false })).toEqual({
      repartir: false,
      liquidar: false,
      anular: true,
    });
  });

  it('uno cerrado no ofrece nada y sin ver montos no se liquida', () => {
    expect(accionesDelRetiro({ estado: 'liquidado', disponible: '0.00' } as Retiro, todos)).toEqual({
      repartir: false,
      liquidar: false,
      anular: false,
    });
    expect(accionesDelRetiro({ estado: 'abierto', disponible: null } as Retiro, todos).liquidar).toBe(false);
  });
});
