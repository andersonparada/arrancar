import { describe, expect, it } from 'vitest';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import {
  alternarRecibo,
  diferenciaDelDeposito,
  edicionInicialDeDeposito,
  erroresDelDeposito,
  marcarOQuitarTodos,
  sinReciboEnCentavos,
  sobreElTope,
  solicitudDeDeposito,
  totalDelDeposito,
  totalMarcado,
} from './edicion-de-deposito';

const recibo = (cobroId: string, monto: string): ReciboPendiente => ({
  cobroId,
  numeroImpreso: `RC-${cobroId}`,
  fecha: '2026-12-01',
  clienteNombre: 'Cliente',
  monto,
  registradoPor: null,
  dias: 1,
  tramo: 'hasta_2_dias',
});
const recibos = [recibo('a', '100.00'), recibo('b', '50.50'), recibo('c', '10.00')];

describe('edición del depósito de efectivo', () => {
  it('suma solo los recibos marcados', () => {
    expect(totalMarcado(recibos, [])).toBe(0);
    expect(totalMarcado(recibos, ['a', 'b'])).toBe(15050);
  });

  it('sin monto escrito deposita lo que suman los recibos, sin diferencia', () => {
    const edicion = { ...edicionInicialDeDeposito(), cobroIds: ['a', 'b'], cuentaBancariaId: 'cta' };
    expect(diferenciaDelDeposito(edicion, 15050)).toBe(0);
    expect(erroresDelDeposito(edicion, 15050)).toEqual({});
    expect(solicitudDeDeposito(edicion, 15050)).toEqual({
      cuentaBancariaId: 'cta',
      cobroIds: ['a', 'b'],
      montoDepositado: '150.50',
    });
  });

  it('una diferencia pide el motivo y viaja con él; sin diferencia el motivo no viaja', () => {
    const edicion = {
      ...edicionInicialDeDeposito(),
      cobroIds: ['a'],
      cuentaBancariaId: 'cta',
      montoDepositado: '95.00',
    };
    expect(diferenciaDelDeposito(edicion, 10000)).toBe(-500);
    expect(erroresDelDeposito(edicion, 10000)).toHaveProperty('motivoDeDiferencia');
    const conMotivo = { ...edicion, motivoDeDiferencia: ' Faltó dinero ', referencia: ' B-1 ' };
    expect(solicitudDeDeposito(conMotivo, 10000)).toMatchObject({
      montoDepositado: '95.00',
      motivoDeDiferencia: 'Faltó dinero',
      referencia: 'B-1',
    });
    const cuadra = { ...conMotivo, montoDepositado: '100.00' };
    expect(solicitudDeDeposito(cuadra, 10000)).not.toHaveProperty('motivoDeDiferencia');
  });

  it('pide recibos, cuenta y un monto válido', () => {
    const errores = erroresDelDeposito({ ...edicionInicialDeDeposito(), montoDepositado: 'abc' }, 0);
    expect(Object.keys(errores).sort()).toEqual(['cobroIds', 'cuentaBancariaId', 'montoDepositado']);
  });

  it('deposita ventas sin recibo, solas o sumadas a los recibos', () => {
    const edicion = { ...edicionInicialDeDeposito(), cuentaBancariaId: 'cta', montoSinRecibo: '400.00' };
    expect(totalDelDeposito(edicion, 0)).toBe(40000);
    expect(erroresDelDeposito(edicion, 40000)).toEqual({});
    expect(solicitudDeDeposito(edicion, 40000)).toEqual({
      cuentaBancariaId: 'cta',
      cobroIds: [],
      montoSinRecibo: '400.00',
      montoDepositado: '400.00',
    });
    expect(sobreElTope(edicion, 30000)).toBe(10000);
    expect(sobreElTope(edicion, 50000)).toBe(0);
    expect(sinReciboEnCentavos({ ...edicion, montoSinRecibo: '-3.50' })).toBe(-350);
  });

  it('marca y quita recibos, de uno en uno o todos', () => {
    expect(alternarRecibo(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarRecibo(['a', 'b'], 'a')).toEqual(['b']);
    expect(marcarOQuitarTodos(['a'], recibos)).toEqual(['a', 'b', 'c']);
    expect(marcarOQuitarTodos(['a', 'b', 'c'], recibos)).toEqual([]);
  });
});
