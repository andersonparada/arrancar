/**
 * CXC-DG-C con el módulo Bancos: el banco va por «Depositar efectivo», y los eventos de depósito y de cobro llevan todo
 * lo que usará la partida.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  COBROS,
  DEPOSITOS,
  guardadoAl,
  prepararGuardado,
  reciboDirecto,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;

const eventos: Array<{ nombre: string; datos: Record<string, unknown> }> = [];
const NOMBRES = [
  'cuentas-por-cobrar.deposito_de_efectivo_registrado',
  'cuentas-por-cobrar.deposito_de_efectivo_anulado',
  'cuentas-por-cobrar.cobro_registrado',
  'cuentas-por-cobrar.cobro_anulado',
] as const;
const dejarDeEscuchar = NOMBRES.map((nombre) =>
  busEventos.suscribir(nombre, (datos) => void eventos.push({ nombre, datos: datos as never })),
);

const salida = (efectivo: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(SALIDAS, { destino: 'dueno', entregadoA: 'Ana', motivo: 'Retiro', efectivo, ...cambios });
const boleta = (numero: string) => ({ destino: 'banco', banco: 'BI', cuenta: '01-22', boleta: numero });
const dada = async (efectivo: string) => expect((await salida(efectivo)).estado).toBe(201);
const efectivoAl = async (fecha: string) => (await guardadoAl(e, fecha)).efectivo;

afterAll(() => {
  dejarDeEscuchar.forEach((dejar) => dejar());
  vi.useRealTimers();
});

describe('salidas, depósitos y cobros con el módulo Bancos', () => {
  let cuentaBancariaId: string;
  let reciboId: string;

  beforeAll(async () => {
    e = await prepararGuardado(entorno, {
      nombre: 'SalidasConBancos',
      modulos: ['terceros', 'cuentas-por-cobrar', 'bancos'],
      desde: '2026-12-14',
    });
    cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de la finca');
    reciboId = await reciboDirecto(e, '1000.00');
  });

  it('al banco va por «Depositar efectivo»', async () => {
    expect((await salida('10.00', boleta('1'))).cuerpo.error.codigo).toBe('salida_al_banco_con_bancos');
  });

  it('un depósito publica un solo evento, y corregir su boleta, la anulación y el nuevo', async () => {
    await dada('400.00');
    eventos.length = 0;
    const pedido = {
      ...{ cuentaBancariaId, cobroIds: [reciboId], montoSinRecibo: '-400.00' },
      ...{ montoDepositado: '600.00', referencia: 'B-1' },
    };
    const primero = await e.dueno.post(DEPOSITOS, pedido);
    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(201);
    expect(await efectivoAl('2026-12-14')).toBe('0.00');
    expect(eventos).toHaveLength(1);
    expect(eventos[0]).toMatchObject({
      nombre: 'cuentas-por-cobrar.deposito_de_efectivo_registrado',
      datos: { cuentaBancariaId, totalCentavos: 60000, faltanteCentavos: 0, sobranteCentavos: 0 },
    });
    eventos.length = 0;
    const corregido = await e.dueno.post(`${DEPOSITOS}/${primero.cuerpo.id}/corregir`, {
      ...{ ...pedido, referencia: 'B-2', motivoDeCorreccion: 'Boleta mal copiada' },
    });
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(201);
    expect(eventos.map(({ nombre }) => nombre)).toEqual([
      'cuentas-por-cobrar.deposito_de_efectivo_anulado',
      'cuentas-por-cobrar.deposito_de_efectivo_registrado',
    ]);
    expect(eventos[0]!.datos).toMatchObject({ depositoId: primero.cuerpo.id, fechaDeAnulacion: '2026-12-14' });
    expect(eventos[1]!.datos).toMatchObject({ reemplazaAId: primero.cuerpo.id, referencia: 'B-2' });
  });

  it('el cobro al banco dice a qué cuenta entró, al registrarse y al anularse', async () => {
    eventos.length = 0;
    const cobro = await e.dueno.post(COBROS, {
      ...{ clienteId: e.clienteId, forma: 'deposito', medio: 'transferencia', cuentaBancariaId, monto: '100.00' },
      ...{ anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'pago_de_control' },
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const anulado = await e.dueno.post(`${COBROS}/${cobro.cuerpo.id}/anular`, { motivo: 'Error' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    const { movimientoId } = cobro.cuerpo;
    expect(eventos.map(({ datos }) => datos)).toEqual([
      expect.objectContaining({ movimientoId, cuentaBancariaId }),
      expect.objectContaining({
        ...{ forma: 'deposito', movimientoId, cuentaBancariaId },
        ...{ anulacionEnBancos: 'con_inverso', fechaDeAnulacion: '2026-12-14', fechaEnBancos: '2026-12-14' },
      }),
    ]);
  });

  it('con misma_fecha, anulado otro día, el evento da las dos fechas', async () => {
    const cobro = await e.dueno.post(COBROS, {
      ...{ clienteId: e.clienteId, forma: 'deposito', medio: 'transferencia', cuentaBancariaId, monto: '1000.00' },
      ...{ anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'pago_de_control' },
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    await viajarA('2026-12-20', [e.dueno]);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const variable = '/api/configuracion/bancos.anulaciones.misma_fecha';
    await entorno.soporte.put(variable, { nivel: 'empresa', valor: true, motivo: 'Prueba' });
    eventos.length = 0;

    const anulado = await e.dueno.post(`${COBROS}/${cobro.cuerpo.id}/anular`, { motivo: 'Error' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(eventos.map(({ datos }) => datos)).toEqual([
      expect.objectContaining({ fechaDeAnulacion: '2026-12-20', fechaEnBancos: '2026-12-14' }),
    ]);
  });
});
