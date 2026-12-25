/**
 * FINCA-RESTOS dinero: un depósito anotado después del saldo inicial no está en el ajuste, así que corregir su fecha o
 * anularlo no pide ninguna salida; vale cuando se anotó el primero de la cadena de correcciones.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { avisoDeDineroYaContado } from '../modulos/cuentas-por-cobrar/dominio/conteos/papeles-atrasados.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  autorizarCorreccion,
  contado,
  DEPOSITOS,
  prepararGuardado,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let cuentaBancariaId: string;

async function depositar(monto: string, fecha: string): Promise<string> {
  const pedido = { cuentaBancariaId, montoSinRecibo: monto, montoDepositado: monto, fecha };
  const respuesta = await e.dueno.post(DEPOSITOS, pedido);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

async function anular(id: string): Promise<string[]> {
  const respuesta = await e.dueno.post(`${DEPOSITOS}/${id}/anular`, { motivo: 'No se hizo' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.avisos as string[];
}

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'DepositoTrasAjuste',
    modulos: ['terceros', 'cuentas-por-cobrar', 'bancos'],
    desde: '2027-01-02',
  });
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta del depósito tardío');
  await contado(e, 6000);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('depósitos frente a un saldo inicial', () => {
  it('avisa al anular el que se anotó antes del ajuste, y no el que se anotó después', async () => {
    const deAntes = await depositar('100.00', '2027-01-02');
    await viajarA('2027-01-05', [e.dueno, e.autoriza.cliente]);
    const conteo = await e.dueno.post(CONTEOS, { efectivo: '7000.00' });
    expect(conteo.estado, JSON.stringify(conteo.cuerpo)).toBe(201);
    const ajuste = await e.dueno.post(`${CONTEOS}/${conteo.cuerpo.id}/ajustes`, {
      tipo: 'saldo_inicial',
      motivo: 'Lo que había al empezar',
    });
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);
    const tardio = await depositar('500.00', '2027-01-03');

    const base = { cuentaBancariaId, montoSinRecibo: '500.00', montoDepositado: '500.00' };
    const boleta = { ...base, fecha: '2027-01-03', referencia: 'B-9', motivoDeCorreccion: 'Boleta mal copiada' };
    const corregido = await e.dueno.post(`${DEPOSITOS}/${tardio}/corregir`, boleta);
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(201);
    const movido = { ...base, fecha: '2027-01-05', motivoDeCorreccion: 'Era de hoy' };
    const autorizacionId = await autorizarCorreccion(e, { depositoId: corregido.cuerpo.id, ...movido });
    const deHoy = await e.dueno.post(`${DEPOSITOS}/${corregido.cuerpo.id}/corregir`, { ...movido, autorizacionId });
    expect(deHoy.estado, JSON.stringify(deHoy.cuerpo)).toBe(201);

    expect(deHoy.cuerpo.avisos).toEqual([]);
    expect(await anular(deHoy.cuerpo.id)).toEqual([]);
    expect(await anular(deAntes)).toEqual([avisoDeDineroYaContado('2027-01-05')]);
  });
});
