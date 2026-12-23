/**
 * VCJ-8, puntos 27 y 30-a: con la fecha de inicio en el futuro no se vende ni se entrega; el pedido sin anticipo, que
 * todavía no es venta, sí se toma.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarElInicio } from './soporte/escenario-de-saldos-de-clientes.js';
import { VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import { deCien, nuevoCliente, pedidoCon, prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const MENSAJE =
  'Su empresa empieza en Arrancar el 01/01/2027 (fecha de inicio): antes de ese día no se registran ventas ni entregas. Si ya empezó, corrija la fecha de inicio en los datos de la empresa.';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'InicioFuturo');
});

describe('con el inicio en el futuro', () => {
  it('no se vende hoy ni se entrega un pedido; el pedido sin anticipo sí se toma', async () => {
    const cliente = await nuevoCliente(e, 'Futuro');
    const pedido = () => e.dueno.post(VENTAS, ventaDe(e, deCien(e, '', pedidoCon(cliente, { anticipo: undefined }))));
    const antes = await pedido();
    await fijarElInicio(e.cuenta, '2027-01-01');

    const venta = await e.dueno.post(VENTAS, ventaDe(e, deCien(e)));
    const entrega = await e.dueno.post(`${VENTAS}/${antes.cuerpo.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '100.00' }],
    });
    const despues = await pedido();

    expect(venta.cuerpo.error).toMatchObject({ codigo: 'fecha_anterior_al_inicio', mensaje: MENSAJE });
    expect(entrega.cuerpo.error).toMatchObject({ codigo: 'fecha_anterior_al_inicio', mensaje: MENSAJE });
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
  });
});
