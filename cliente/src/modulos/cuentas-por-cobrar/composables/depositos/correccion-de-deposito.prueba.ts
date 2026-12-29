import { describe, expect, it } from 'vitest';
import type { DepositoConRecibos } from '../../servicios/tipos-de-depositos';
import {
  edicionParaCorregir,
  erroresDeLaCorreccion,
  montoQueSigue,
  recibosParaCorregir,
} from './correccion-de-deposito';
import { cuentasDelDeposito } from './cuentas-del-deposito';

const DEPOSITO = {
  cobroIds: ['a'],
  cuentaBancariaId: 'cta',
  fecha: '2026-12-15',
  montoSinRecibo: '0.00',
  montoDepositado: '100.00',
  motivoDeDiferencia: null,
  motivoDeExceso: null,
  diferencia: '0.00',
  referencia: 'B-1',
  recibos: [{ cobroId: 'a', numeroImpreso: 'RC-1', fecha: '2026-12-14', clienteNombre: 'Cliente', monto: '100.00' }],
} as unknown as DepositoConRecibos;

const CONTEXTO = { marcadoCentavos: 10000, topeCentavos: null, sinMarcarCentavos: 0 };

describe('corregir un depósito', () => {
  it('lo que no iba de los recibos no se escribe en el campo y se conserva al cambiar la boleta', () => {
    const edicion = edicionParaCorregir({ ...DEPOSITO, montoSinRecibo: '-1700.00', montoDepositado: '4000.00' });
    expect(edicion).toMatchObject({ montoSinRecibo: '', yaNoIbaCentavos: -170000 });
    const contexto = { marcadoCentavos: 570000, topeCentavos: 0, sinMarcarCentavos: 0 };
    expect(cuentasDelDeposito(edicion, contexto).sinReciboCentavos).toBe(-170000);
    const otra = { ...edicion, montoDepositado: '4500.00' };
    expect(cuentasDelDeposito(otra, contexto)).toMatchObject({ sinReciboCentavos: -120000, diferenciaCentavos: 0 });
  });

  it('parte de lo que dice el depósito y pide el motivo', () => {
    const edicion = edicionParaCorregir(DEPOSITO);
    expect(edicion).toMatchObject({ cobroIds: ['a'], montoSinRecibo: '', referencia: 'B-1' });
    expect(erroresDeLaCorreccion(edicion, CONTEXTO)).toHaveProperty('motivoDeCorreccion');
    expect(erroresDeLaCorreccion({ ...edicion, motivoDeCorreccion: 'Boleta' }, CONTEXTO)).toEqual({});
  });

  it('ofrece sus recibos y los pendientes, sin repetir', () => {
    const pendientes = [{ cobroId: 'a' }, { cobroId: 'b' }] as unknown as Parameters<typeof recibosParaCorregir>[1];
    expect(recibosParaCorregir(DEPOSITO, pendientes).map(({ cobroId }) => cobroId)).toEqual(['a', 'b']);
  });
});

describe('lo depositado cuando se corrige lo sin recibo', () => {
  const deposito = { ...DEPOSITO, montoSinRecibo: '1000.00', montoDepositado: '1840.00' };
  const con = (montoSinRecibo: string, montoDepositado = '1840.00') => ({
    ...edicionParaCorregir(deposito),
    montoSinRecibo,
    montoDepositado,
  });

  it('se mueve en la misma cantidad', () => {
    expect(montoQueSigue(deposito, con('3,000.00'), '1840.00')).toBe('3840.00');
    expect(montoQueSigue(deposito, con(''), '1840.00')).toBe('840.00');
  });

  it('no toca un monto que la persona escribió ni se calcula con una cifra mal escrita', () => {
    expect(montoQueSigue(deposito, con('3000', '2000.00'), '1840.00')).toBeNull();
    expect(montoQueSigue(deposito, con('3000.'), '1840.00')).toBeNull();
    expect(montoQueSigue(deposito, con('-5'), '1840.00')).toBeNull();
  });
});
