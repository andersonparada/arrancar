import { describe, expect, it } from 'vitest';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import {
  alternarRecibo,
  edicionInicialDeDeposito,
  erroresDelDeposito,
  marcarOQuitarTodos,
  solicitudDeDeposito,
  totalMarcado,
} from './edicion-de-deposito';
import { cuentasDelDeposito } from './cuentas-del-deposito';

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

  const contexto = (marcadoCentavos: number, topeCentavos: number | null = null) => ({
    marcadoCentavos,
    topeCentavos,
  });
  const conCuenta = (cambios: Partial<ReturnType<typeof edicionInicialDeDeposito>>) => ({
    ...edicionInicialDeDeposito(),
    cuentaBancariaId: 'cta',
    ...cambios,
  });

  it('sin monto escrito deposita lo que suman los recibos, sin diferencia', () => {
    const edicion = conCuenta({ cobroIds: ['a', 'b'] });
    expect(erroresDelDeposito(edicion, contexto(15050))).toEqual({});
    expect(solicitudDeDeposito(edicion, contexto(15050))).toEqual({
      cuentaBancariaId: 'cta',
      cobroIds: ['a', 'b'],
      montoDepositado: '150.50',
    });
  });

  it('depositar menos: por omisión el resto sigue guardado, con lo sin recibo en negativo y sin motivo', () => {
    const edicion = conCuenta({ cobroIds: ['a'], montoDepositado: '4000.00' });
    const hoy = contexto(570000, -12314);
    expect(erroresDelDeposito(edicion, hoy)).toEqual({});
    expect(solicitudDeDeposito(edicion, hoy)).toEqual({
      ...{ cuentaBancariaId: 'cta', cobroIds: ['a'] },
      ...{ montoSinRecibo: '-1700.00', montoDepositado: '4000.00' },
    });
    expect(cuentasDelDeposito(edicion, hoy)).toMatchObject({ preguntaPorElResto: true, noVaCentavos: 170000 });
  });

  it('si falta dinero es un faltante, que pide motivo', () => {
    const edicion = conCuenta({ cobroIds: ['a'], montoDepositado: '95.00', eleccionDelResto: 'falta' });
    expect(cuentasDelDeposito(edicion, contexto(10000)).diferenciaCentavos).toBe(-500);
    expect(erroresDelDeposito(edicion, contexto(10000))).toHaveProperty('motivoDeDiferencia');
    const conMotivo = { ...edicion, motivoDeDiferencia: ' Faltó dinero ', referencia: ' B-1 ' };
    expect(solicitudDeDeposito(conMotivo, contexto(10000))).toMatchObject({
      montoDepositado: '95.00',
      motivoDeDiferencia: 'Faltó dinero',
      referencia: 'B-1',
    });
    const cuadra = { ...conMotivo, montoDepositado: '100.00' };
    expect(solicitudDeDeposito(cuadra, contexto(10000))).not.toHaveProperty('motivoDeDiferencia');
  });

  it('con parte ya usada, sin monto escrito deposita lo marcado menos eso, sin mostrar negativos', () => {
    const edicion = conCuenta({ cobroIds: ['a'] });
    expect(cuentasDelDeposito(edicion, contexto(570000, -12314))).toMatchObject({
      totalCentavos: 557686,
      sinReciboCentavos: -12314,
      diferenciaCentavos: 0,
    });
    expect(erroresDelDeposito(conCuenta({}), contexto(0, -12314))).toHaveProperty('cobroIds');
    expect(cuentasDelDeposito(conCuenta({}), contexto(0, -12314)).faltanRecibos).toBe(true);
  });

  it('pide recibos, cuenta y un monto válido', () => {
    const edicion = { ...edicionInicialDeDeposito(), montoDepositado: 'abc' };
    expect(Object.keys(erroresDelDeposito(edicion, contexto(0))).sort()).toEqual([
      'cobroIds',
      'cuentaBancariaId',
      'montoDepositado',
    ]);
    expect(erroresDelDeposito(conCuenta({ montoSinRecibo: '-3' }), contexto(0))).toHaveProperty('montoSinRecibo');
  });

  it('deposita ventas sin recibo, y dice cuánto pasan de lo que hay', () => {
    const edicion = conCuenta({ montoSinRecibo: '400.00' });
    expect(solicitudDeDeposito(edicion, contexto(0))).toEqual({
      cuentaBancariaId: 'cta',
      cobroIds: [],
      montoSinRecibo: '400.00',
      montoDepositado: '400.00',
    });
    expect(cuentasDelDeposito(edicion, contexto(0, 30000)).sobreElTopeCentavos).toBe(10000);
    expect(cuentasDelDeposito(edicion, contexto(0, 50000)).sobreElTopeCentavos).toBe(0);
  });

  it('marca y quita recibos, de uno en uno o todos', () => {
    expect(alternarRecibo(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarRecibo(['a', 'b'], 'a')).toEqual(['b']);
    expect(marcarOQuitarTodos(['a'], recibos)).toEqual(['a', 'b', 'c']);
    expect(marcarOQuitarTodos(['a', 'b', 'c'], recibos)).toEqual([]);
  });
});
