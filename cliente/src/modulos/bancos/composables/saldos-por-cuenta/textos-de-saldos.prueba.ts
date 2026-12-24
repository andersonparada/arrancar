import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { cifrasDeLaCuenta, detalleDeCuenta, estadoDeConciliacion, textoDelSaldoSegunBanco } from './textos-de-saldos';
import { errorDeLaFecha, filtroDeLaConsulta, filtrosPorOmision } from './filtros-de-saldos';

beforeEach(() => setActivePinia(createPinia()));

describe('textos de saldos por cuenta', () => {
  it('dice hasta qué mes está conciliada y si está atrasada', () => {
    expect(estadoDeConciliacion({ ultimaConciliacion: { anio: 2026, mes: 9 }, atrasada: true })).toEqual({
      texto: 'Conciliada hasta 09/2026',
      atrasada: true,
    });
    expect(estadoDeConciliacion({ ultimaConciliacion: null, atrasada: false }).texto).toBe('Sin conciliar');
  });

  it('identifica la cuenta con banco y número', () => {
    expect(detalleDeCuenta({ bancoNombre: 'Banrural', numero: '123' })).toBe('Banrural · 123');
    expect(detalleDeCuenta({ bancoNombre: null, numero: '123' })).toBe('123');
  });
});

describe('saldo que debería mostrar el banco', () => {
  const base = { tipo: 'monetaria' as const, moneda: 'GTQ', saldoSegunBanco: '0.00' };

  it('sin ninguna conciliación no muestra un cero: dice que falta conciliar', () => {
    expect(textoDelSaldoSegunBanco({ ...base, ultimaConciliacion: null })).toBe('Sin conciliar todavía');
  });

  it('ya conciliada muestra la cifra, también si es cero', () => {
    expect(textoDelSaldoSegunBanco({ ...base, ultimaConciliacion: { anio: 2026, mes: 9 } })).toContain('0.00');
  });
});

describe('filtros de saldos por cuenta', () => {
  it('arranca con todas las cuentas a hoy', () => {
    expect(filtrosPorOmision(new Date(2026, 10, 5))).toEqual({ cuentaBancariaId: null, fecha: '2026-11-05' });
  });

  it('pide la fecha y manda solo lo elegido', () => {
    expect(errorDeLaFecha({ cuentaBancariaId: null, fecha: '' })).toMatch(/fecha de corte/);
    expect(filtroDeLaConsulta({ cuentaBancariaId: null, fecha: '2026-11-05' })).toEqual({
      fecha: '2026-11-05',
      cuentaBancariaId: undefined,
    });
  });
});

describe('cifras de la cuenta', () => {
  const cuenta = {
    tipo: 'monetaria',
    limiteDeCredito: null,
    saldoEnLibros: '500.00',
    chequesPosfechados: '100.00',
    disponible: '400.00',
    fondosInsuficientes: false,
  } as never;

  it('en una cuenta de depósito: saldo, posfechados y disponible', () => {
    expect(cifrasDeLaCuenta(cuenta).map((cifra) => cifra.etiqueta)).toEqual([
      'Saldo en libros',
      'Cheques posfechados',
      'Disponible después de posfechados',
    ]);
  });

  it('en una tarjeta: saldo por pagar positivo, límite y disponible de crédito, sin posfechados', () => {
    const tarjeta = {
      ...(cuenta as object),
      tipo: 'tarjeta_de_credito',
      limiteDeCredito: '5000.00',
      saldoEnLibros: '-1200.50',
    } as never;
    expect(cifrasDeLaCuenta(tarjeta)).toEqual([
      { etiqueta: 'Saldo por pagar', monto: '1200.50', destacada: true },
      { etiqueta: 'Límite de crédito', monto: '5000.00' },
      { etiqueta: 'Disponible de crédito', monto: '3799.50', destacada: true, alerta: false },
    ]);
  });

  it('avisa si lo debido pasa el límite', () => {
    const tarjeta = {
      ...(cuenta as object),
      tipo: 'tarjeta_de_credito',
      limiteDeCredito: '1000.00',
      saldoEnLibros: '-1200.00',
    } as never;
    expect(cifrasDeLaCuenta(tarjeta)[2]).toMatchObject({ monto: '-200.00', alerta: true });
  });
});
