import { describe, expect, it } from 'vitest';
import type { DepositoConRecibos } from '../../servicios/tipos-de-depositos';
import { edicionParaCorregir, erroresDeLaCorreccion, recibosParaCorregir } from './correccion-de-deposito';

const DEPOSITO = {
  cobroIds: ['a'],
  cuentaBancariaId: 'cta',
  fecha: '2026-12-15',
  montoSinRecibo: '0.00',
  montoDepositado: '100.00',
  motivoDeDiferencia: null,
  motivoDeExceso: null,
  referencia: 'B-1',
  recibos: [{ cobroId: 'a', numeroImpreso: 'RC-1', fecha: '2026-12-14', clienteNombre: 'Cliente', monto: '100.00' }],
} as unknown as DepositoConRecibos;

describe('corregir un depósito', () => {
  it('parte de lo que dice el depósito y pide el motivo', () => {
    const edicion = edicionParaCorregir(DEPOSITO);
    expect(edicion).toMatchObject({ cobroIds: ['a'], montoSinRecibo: '', referencia: 'B-1' });
    expect(erroresDeLaCorreccion(edicion, 10000)).toHaveProperty('motivoDeCorreccion');
    expect(erroresDeLaCorreccion({ ...edicion, motivoDeCorreccion: 'Boleta' }, 10000)).toEqual({});
  });

  it('ofrece sus recibos y los pendientes, sin repetir', () => {
    const pendientes = [{ cobroId: 'a' }, { cobroId: 'b' }] as unknown as Parameters<typeof recibosParaCorregir>[1];
    expect(recibosParaCorregir(DEPOSITO, pendientes).map(({ cobroId }) => cobroId)).toEqual(['a', 'b']);
  });
});
