import { describe, expect, it } from 'vitest';
import type { ChequeraParaPagar, CuentaParaPagar } from '../../servicios/referencias-de-planilla.api';
import {
  avisoSinPermisoDeMedios,
  opcionesDeChequeras,
  sinDisponibles,
  opcionesDeCuentas,
  unicaOpcion,
} from './opciones-de-medios';

const cuenta = (id: string, nombre: string, extra: Partial<CuentaParaPagar> = {}): CuentaParaPagar => ({
  id,
  nombre,
  bancoNombre: null,
  tipo: 'monetaria',
  moneda: 'GTQ',
  activo: true,
  ...extra,
});

describe('opcionesDeCuentas', () => {
  it('ofrece solo cuentas activas en quetzales que no son tarjeta, por nombre', () => {
    const opciones = opcionesDeCuentas([
      cuenta('b', 'Zeta'),
      cuenta('a', 'Alfa', { bancoNombre: 'Banrural' }),
      cuenta('c', 'Dólares', { moneda: 'USD' }),
      cuenta('d', 'Tarjeta', { tipo: 'tarjeta_de_credito' }),
      cuenta('e', 'Vieja', { activo: false }),
    ]);
    expect(opciones.map((o) => o.valor)).toEqual(['a', 'b']);
    expect(opciones[0]!.texto).toBe('Alfa · Banrural');
  });
});

describe('opcionesDeChequeras', () => {
  const chequera = (id: string, extra: Partial<ChequeraParaPagar> = {}): ChequeraParaPagar => ({
    id,
    cuentaBancariaNombre: 'Alfa',
    serie: null,
    desde: 1,
    hasta: 50,
    activa: true,
    deApertura: false,
    disponibles: 10,
    ...extra,
  });

  it('deja las que sirven para emitir', () => {
    const opciones = opcionesDeChequeras([
      chequera('1'),
      chequera('2', { activa: false }),
      chequera('3', { deApertura: true }),
      chequera('4', { disponibles: 0 }),
    ]);
    expect(opciones.map((o) => o.valor)).toEqual(['1']);
  });

  it('dice cuántos cheques quedan', () => {
    expect(opcionesDeChequeras([chequera('1', { disponibles: 1, serie: 'A' })])[0]!.texto).toBe(
      'Alfa · serie A · 1 cheque disponible',
    );
  });
});

describe('unicaOpcion', () => {
  it('solo elige sola si hay una', () => {
    expect(unicaOpcion([{ valor: 'x', texto: 'X' }])).toBe('x');
    expect(unicaOpcion([])).toBe('');
    expect(
      unicaOpcion([
        { valor: 'x', texto: 'X' },
        { valor: 'y', texto: 'Y' },
      ]),
    ).toBe('');
  });
});

describe('avisoSinPermisoDeMedios', () => {
  it('con solo las cuentas, el cheque pide las chequeras y la transferencia no avisa', () => {
    const permisos = { cuentas: true, chequeras: false };
    expect(avisoSinPermisoDeMedios('cheques', permisos)).toContain('no puede ver las chequeras');
    expect(avisoSinPermisoDeMedios('transferencia', permisos)).toBeNull();
  });

  it('con solo las chequeras, la transferencia pide las cuentas y el cheque no avisa', () => {
    const permisos = { cuentas: false, chequeras: true };
    expect(avisoSinPermisoDeMedios('transferencia', permisos)).toContain('cuentas bancarias');
    expect(avisoSinPermisoDeMedios('cheques', permisos)).toBeNull();
  });

  it('el efectivo no depende de Bancos', () => {
    expect(avisoSinPermisoDeMedios('efectivo', { cuentas: false, chequeras: false })).toBeNull();
  });
});

describe('sinDisponibles', () => {
  it('quita cuántos cheques quedan para nombrar la chequera en una frase', () => {
    expect(sinDisponibles('Cuenta de la finca · 49 cheques disponibles')).toBe('Cuenta de la finca');
    expect(sinDisponibles('Cuenta de la finca · serie A · 1 cheque disponible')).toBe('Cuenta de la finca · serie A');
    expect(sinDisponibles('Cuenta de la finca · Banco de Ejemplo')).toBe('Cuenta de la finca · Banco de Ejemplo');
  });
});
