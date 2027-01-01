/** LC-DP en la bandeja de DTE: la vista previa dice por fila lo que confirmar rechazaría, y lo de cada factura no va por tanda. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { prepararBandejaGeneral, RUTA_DTE, type BandejaGeneral } from './soporte/escenario-de-bandeja.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let bandeja: BandejaGeneral;
let cuentaBancariaId: string;
let conceptoId: string;

const propietario = () => bandeja.escenario.cuenta.propietario;

const respuesta = (cambios: Record<string, unknown> = {}) => ({
  ...{ situacion: 'pagada', forma: 'efectivo', fecha: null, movimientoBancarioId: null, sinRetener: [] },
  ...{ tratoDeLaRetencion: null, medioDelTercero: null, observacion: null },
  ...cambios,
});

const completar = (ids: string[], cambios: Record<string, unknown>) =>
  propietario().patch(RUTA_DTE, { ids, cambios, aplicarPropuestas: [] });

/** Una fila del destino propio con su «¿Ya se pagó?» contestado, como queda al completarla sola. */
async function fila(pago: Record<string, unknown> | null): Promise<string> {
  const id = await bandeja.sembrar();
  const completada = await completar([id], { destino: 'libro-de-compras', pago });
  expect(completada.estado, JSON.stringify(completada.cuerpo)).toBe(200);
  return id;
}

async function revisar(ids: string[]): Promise<string[]> {
  const { estado, cuerpo } = await propietario().post(`${RUTA_DTE}/vista-previa`, { ids });
  expect(estado, JSON.stringify(cuerpo)).toBe(200);
  return cuerpo.resultados.map((r: { error?: { codigo: string } }) => r.error?.codigo ?? 'lista');
}

async function debito(monto: string): Promise<string> {
  const { estado, cuerpo } = await propietario().post('/api/bancos/notas', {
    ...{ cuentaBancariaId, tipo: 'debito', fecha: new Date().toLocaleDateString('sv'), monto, conceptoId },
    ...{ referencia: null, beneficiario: null, observaciones: null },
  });
  expect(estado, JSON.stringify(cuerpo)).toBe(201);
  return cuerpo.id as string;
}

beforeAll(async () => {
  bandeja = await prepararBandejaGeneral(entorno, {
    usuario: 'bandejapagadas',
    nitDelProveedor: nitValido('4600001'),
    modulos: ['terceros', 'libro-de-compras', 'bancos'],
  });
  cuentaBancariaId = await crearCuentaBancaria(propietario(), 'Principal', '5000.00');
  conceptoId = await conceptoGeneral(propietario());
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: bandeja.escenario.cuenta.empresaId });
  const encendida = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
    ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
  });
  expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
});

afterAll(() => vi.restoreAllMocks());

describe('la vista previa revisa «¿Ya se pagó?» de cada fila', () => {
  it('dice las mismas reglas del registro a mano', async () => {
    const ids = [
      await fila(respuesta()),
      await fila(null),
      await fila(respuesta({ forma: 'banco' })),
      await fila(respuesta({ sinRetener: ['isr'], tratoDeLaRetencion: 'absorbida' })),
      await fila({ situacion: 'pendiente' }),
    ];

    expect(await revisar(ids)).toEqual([
      'lista',
      'falta_contestar_si_se_pago',
      'falta_el_movimiento_del_banco',
      'retencion_que_no_existe',
      'lista',
    ]);
  });

  it('suma entre filas lo que ya se apartó del mismo movimiento', async () => {
    const datos = respuesta({ forma: 'banco', movimientoBancarioId: await debito('1120.00') });

    expect(await revisar([await fila(datos), await fila(datos)])).toEqual([
      'lista',
      'movimiento_no_sirve_para_el_pago',
    ]);
  });
});

describe('lo que se contesta en cada factura', () => {
  it.each([
    ['el banco con Bancos activo', { forma: 'banco' }, 'pago_por_banco_va_por_factura'],
    ['«no le retuve»', { sinRetener: ['isr'], tratoDeLaRetencion: 'absorbida' }, 'no_retenido_va_por_factura'],
  ])('%s no se contesta para varias a la vez', async (_nombre, cambios, codigo) => {
    const ids = [await bandeja.sembrar(), await bandeja.sembrar()];

    const { cuerpo } = await completar(ids, { destino: 'libro-de-compras', pago: respuesta(cambios) });

    expect(cuerpo.error?.codigo, JSON.stringify(cuerpo)).toBe(codigo);
  });
});
