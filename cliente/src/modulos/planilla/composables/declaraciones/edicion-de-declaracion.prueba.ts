import { describe, expect, it } from 'vitest';
import {
  datosDePagoABanco,
  datosDePagoDeLaBoleta,
  problemaDeLosRecargos,
  datosDePresentacion,
  pagoABancoCerrado,
  presentacionCerrada,
  problemasDePagoABanco,
  problemasDePresentacion,
} from './edicion-de-declaracion';
import { montoAPagar } from './cuota-minima';

const HOY = '2026-12-15';
const BOLETA = { totalDeLaBoleta: '1950' };

describe('presentar la declaración', () => {
  it('pide el número de la planilla del IGSS', () => {
    expect(problemasDePresentacion(presentacionCerrada(), HOY).numeroDePlanillaIgss).toContain('IGSS');
    expect(problemasDePresentacion({ ...presentacionCerrada(), numeroDePlanillaIgss: ' 12 ' }, HOY)).toHaveProperty(
      'numeroDePlanillaIgss',
    );
  });

  it('no deja una fecha futura', () => {
    const edicion = { ...presentacionCerrada(), ...BOLETA, numeroDePlanillaIgss: 'PL-123', fecha: '2026-12-16' };
    expect(problemasDePresentacion(edicion, HOY)).toHaveProperty('fecha');
    expect(problemasDePresentacion({ ...edicion, fecha: HOY }, HOY)).toEqual({});
  });

  it('pide el total de la boleta y manda los recargos y el motivo', () => {
    const edicion = { ...presentacionCerrada(), numeroDePlanillaIgss: 'PL-123' };
    expect(problemasDePresentacion(edicion, HOY)).toHaveProperty('totalDeLaBoleta');
    const completa = { ...edicion, ...BOLETA, recargos: '5', motivoDelAjuste: ' Otro ' };
    expect(datosDePresentacion(completa)).toMatchObject({ recargos: '5.00', motivoDelAjuste: 'Otro' });
  });

  it('manda solo lo escrito y sin espacios sobrantes', () => {
    const edicion = { ...presentacionCerrada(), ...BOLETA, numeroDePlanillaIgss: ' PL-123 ', observaciones: '  ' };
    expect(datosDePresentacion(edicion)).toEqual({ numeroDePlanillaIgss: 'PL-123', totalDeLaBoleta: '1950.00' });
    expect(datosDePresentacion({ ...edicion, fecha: HOY, observaciones: 'Ok' })).toEqual({
      numeroDePlanillaIgss: 'PL-123',
      totalDeLaBoleta: '1950.00',
      fecha: HOY,
      observaciones: 'Ok',
    });
  });
});

describe('pagar a Bancos', () => {
  it('pide la cuenta y no deja una fecha futura', () => {
    expect(problemasDePagoABanco(pagoABancoCerrado(), HOY)).toHaveProperty('cuentaBancariaId');
    const edicion = { ...pagoABancoCerrado(), cuentaBancariaId: 'c1', fecha: '2027-01-01' };
    expect(problemasDePagoABanco(edicion, HOY)).toHaveProperty('fecha');
    expect(problemasDePagoABanco({ ...edicion, fecha: '' }, HOY)).toEqual({});
  });

  it('manda siempre la clave de idempotencia y nunca montos', () => {
    const datos = datosDePagoABanco({ ...pagoABancoCerrado(), cuentaBancariaId: 'c1', referencia: ' B-1 ' }, 'clave');
    expect(datos).toEqual({ cuentaBancariaId: 'c1', referencia: 'B-1', claveDeIdempotencia: 'clave' });
  });

  it('en la boleta del IGSS, la casilla de recargos vacía se manda como cero, igual que el monto mostrado', () => {
    const presentada = { total: '8800.00', totalDeLaBoleta: '8850.00', recargos: '50.00' };
    const edicion = { ...pagoABancoCerrado(), cuentaBancariaId: 'c1', recargos: '  ' };
    const { recargos } = datosDePagoDeLaBoleta(edicion, 'clave');
    expect(recargos).toBe('0.00');
    expect(montoAPagar(presentada, edicion.recargos)).toBe('8800.00');
    expect(montoAPagar(presentada, recargos!)).toBe(montoAPagar(presentada, edicion.recargos));
    expect(datosDePagoDeLaBoleta({ ...edicion, recargos: '12.5' }, 'clave').recargos).toBe('12.50');
  });
});

describe('los recargos que cambian al pagar', () => {
  const con = (recargos: string, motivoDeLosRecargos = '') => ({
    ...pagoABancoCerrado(),
    recargos,
    motivoDeLosRecargos,
  });

  it('piden motivo solo si no son los de la boleta presentada', () => {
    expect(problemaDeLosRecargos('50.00', con('50'))).toEqual({});
    expect(problemaDeLosRecargos(null, con(''))).toEqual({});
    expect(problemaDeLosRecargos('0.00', con('5'))).toHaveProperty('motivoDeLosRecargos');
    expect(problemaDeLosRecargos('50.00', con(''))).toHaveProperty('motivoDeLosRecargos');
    expect(problemaDeLosRecargos('0.00', con('5', 'Mora'))).toEqual({});
    expect(datosDePagoDeLaBoleta(con('5', ' Mora '), 'clave').motivoDeLosRecargos).toBe('Mora');
  });
});
