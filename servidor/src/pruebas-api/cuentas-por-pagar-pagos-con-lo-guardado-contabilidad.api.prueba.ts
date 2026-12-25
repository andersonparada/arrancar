/**
 * CXC-DG-G con Contabilidad iniciada: la salida y el pago cruzan por «Efectivo para pagos», que queda en cero, y pagar
 * a la vez que se saca otra cosa no se traba.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { viajarA } from './soporte/escenario-de-dinero-guardado.js';
import {
  cobrarDeContado,
  MODULOS_PARA_PAGAR_CON_LO_GUARDADO,
  PAGAR_CON_LO_GUARDADO,
  pedidoDePago,
  prepararPagoConLoGuardado,
  type EscenarioDePagoConLoGuardado,
} from './soporte/escenario-de-pago-con-lo-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDePagoConLoGuardado;
type Rol = 'valores_por_depositar' | 'efectivo_para_pagos' | 'proveedores' | 'puente_de_apertura';
let cuentas: Record<Rol, string>;

const saldo = (rol: Rol) => saldoDeLaCuenta(cuentas[rol]);

beforeAll(async () => {
  e = await prepararPagoConLoGuardado(entorno, {
    nombre: 'PagoContable',
    desde: '2026-12-02',
    modulos: [...MODULOS_PARA_PAGAR_CON_LO_GUARDADO, 'contabilidad'],
  });
  cuentas = await iniciarContabilidadDeVentas<Rol>(e.cuenta, [
    ['valores_por_depositar', null],
    ['efectivo_para_pagos', null],
    ['proveedores', null],
    ['puente_de_apertura', null],
  ]);
  await viajarA('2026-12-10', [e.dueno]);
  await cobrarDeContado(e, 10_000);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('pagar con el dinero guardado en la contabilidad', () => {
  it('la salida y el pago dejan «Efectivo para pagos» en cero y bajan el dinero guardado', async () => {
    const factura = await e.factura('3360.00', { emitida: '2026-12-02' });
    const antes = await saldo('valores_por_depositar');

    const pago = await e.dueno.post(PAGAR_CON_LO_GUARDADO, pedidoDePago(factura, '3360.00'));

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(await saldo('efectivo_para_pagos')).toBe(0);
    expect((await saldo('valores_por_depositar')) - antes).toBe(-336_000);
  });

  it('pagar y sacar otra cosa al mismo tiempo entran los dos cuando alcanza para ambos', async () => {
    const factura = await e.factura('500.00', { emitida: '2026-12-02' });
    const otra = { destino: 'otro', entregadoA: 'Ana', motivo: 'Se necesitaba', efectivo: '100.00' };

    const [pago, salida] = await Promise.all([
      e.dueno.post(PAGAR_CON_LO_GUARDADO, pedidoDePago(factura, '500.00')),
      e.dueno.post(SALIDAS, otra),
    ]);

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
    expect(await saldo('efectivo_para_pagos')).toBe(0);
  });

  it('anular deja la puente en 0.00 y devuelve el dinero guardado y la deuda', async () => {
    const factura = await e.factura('800.00', { emitida: '2026-12-02' });
    const antes = { guardado: await saldo('valores_por_depositar'), deuda: await saldo('proveedores') };
    const pago = await e.dueno.post(PAGAR_CON_LO_GUARDADO, pedidoDePago(factura, '800.00'));
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const anulado = await e.dueno.post(`/api/cuentas-por-pagar/pagos/${pago.cuerpo.id}/anular`, {
      motivo: 'El dinero no salió',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldo('efectivo_para_pagos')).toBe(0);
    expect({ guardado: await saldo('valores_por_depositar'), deuda: await saldo('proveedores') }).toEqual(antes);
  });
});
