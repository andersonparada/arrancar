import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  avisoDeExcesoEnElRetiro,
  datosDeCheques,
  datosDePagoSinBanco,
  datosDeTransferencia,
  edicionDePagoVacia,
  formasDisponibles,
  problemasDelPago,
  resumenDelPago,
} from './edicion-de-pago';

beforeEach(() => setActivePinia(createPinia()));

describe('formasDisponibles', () => {
  it('con Bancos ofrece las de Bancos y sin Bancos solo el efectivo', () => {
    expect(formasDisponibles(true)).toEqual(['transferencia', 'cheques', 'retiro']);
    expect(formasDisponibles(false)).toEqual(['sin_banco']);
  });
});

describe('problemasDelPago', () => {
  it('pide al menos un recibo', () => {
    expect(problemasDelPago(edicionDePagoVacia('transferencia', []))).toHaveProperty('recibos');
  });

  it('pide el medio según la forma', () => {
    expect(problemasDelPago(edicionDePagoVacia('transferencia', ['1']))).toHaveProperty('cuentaBancariaId');
    expect(problemasDelPago(edicionDePagoVacia('cheques', ['1']))).toHaveProperty('chequeraId');
    expect(problemasDelPago(edicionDePagoVacia('retiro', ['1']))).toHaveProperty('retiroId');
    expect(problemasDelPago({ ...edicionDePagoVacia('transferencia', ['1']), cuentaBancariaId: 'c' })).toEqual({});
  });

  it('el efectivo sin banco pide pagador y la constancia de cada persona', () => {
    const edicion = edicionDePagoVacia('sin_banco', ['1', '2']);
    expect(Object.keys(problemasDelPago(edicion))).toEqual(['pagador', 'constancias']);
    const completa = { ...edicion, pagador: 'Don Luis', constancias: { '1': 'firma', '2': 'huella' } as const };
    expect(problemasDelPago(completa)).toEqual({});
  });

  it('dice cuántas constancias faltan', () => {
    const edicion = {
      ...edicionDePagoVacia('sin_banco', ['1', '2']),
      pagador: 'Don Luis',
      constancias: { '1': 'firma' } as const,
    };
    expect(problemasDelPago(edicion).constancias).toContain('una persona');
  });
});

describe('solicitudes', () => {
  it('nunca llevan montos', () => {
    const edicion = { ...edicionDePagoVacia('transferencia', ['1']), cuentaBancariaId: 'c', referencia: ' ref ' };
    expect(datosDeTransferencia(edicion, 'k')).toEqual({
      reciboIds: ['1'],
      cuentaBancariaId: 'c',
      referencia: 'ref',
      claveDeIdempotencia: 'k',
    });
  });

  it('un cheque por recibo en la misma chequera', () => {
    const edicion = { ...edicionDePagoVacia('cheques', ['1', '2']), chequeraId: 'q' };
    expect(datosDeCheques(edicion, 'k').cheques).toEqual([
      { reciboId: '1', chequeraId: 'q' },
      { reciboId: '2', chequeraId: 'q' },
    ]);
  });

  it('el efectivo sin banco lleva la constancia de cada recibo', () => {
    const edicion = {
      ...edicionDePagoVacia('sin_banco', ['1']),
      pagador: ' Luis ',
      constancias: { '1': 'huella' } as const,
    };
    expect(datosDePagoSinBanco(edicion, 'k')).toMatchObject({
      pagador: 'Luis',
      recibos: [{ reciboId: '1', constancia: 'huella' }],
    });
  });
});

describe('resumenDelPago', () => {
  it('dice cuántos, cuánto y de dónde, y sin montos omite la cifra', () => {
    const edicion = edicionDePagoVacia('transferencia', ['1', '2']);
    expect(resumenDelPago(edicion, { total: 30050, medio: 'Cuenta Alfa' })).toContain('2 recibos por');
    expect(resumenDelPago(edicion, { total: null, medio: 'Cuenta Alfa' })).not.toContain(' por ');
    expect(resumenDelPago(edicion, { total: null, medio: 'Cuenta Alfa' })).toContain('Cuenta Alfa');
  });
});

describe('avisoDeExcesoEnElRetiro', () => {
  it('avisa solo cuando lo repartido pasa de lo que queda', () => {
    expect(avisoDeExcesoEnElRetiro(20000, '100.00')).toContain('pasa de lo que queda');
    expect(avisoDeExcesoEnElRetiro(10000, '100.00')).toBeNull();
    expect(avisoDeExcesoEnElRetiro(null, '100.00')).toBeNull();
    expect(avisoDeExcesoEnElRetiro(100, null)).toBeNull();
  });
});
