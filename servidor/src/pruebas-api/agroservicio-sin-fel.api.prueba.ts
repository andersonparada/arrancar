/**
 * RECIBO-1: el agroservicio que no da factura electrónica, de punta a punta, como lo dice el recuadro de la hoja de la
 * finca. Recibo sin FEL con Inventario, deuda, recepción en bodega, aplicación a la siembra y pago con el dinero
 * guardado, al contado y fiado. Los Q500 cuentan una sola vez en cada lugar.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararAgroservicio, type EscenarioDeAgroservicio } from './soporte/escenario-de-agroservicio.js';

const entorno = usarEntornoApi();
let a: EscenarioDeAgroservicio;

beforeAll(async () => {
  a = await prepararAgroservicio(entorno);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('comprar con recibo sin FEL al contado', () => {
  it('deja la deuda, entra a la bodega a Q500, llega a la siembra y se paga con el dinero guardado', async () => {
    const antes = await a.saldos();
    const compra = await a.anotarRecibo('R-20261210');
    expect(await a.documento(compra)).toMatchObject({ total: '500.00', estado: 'pendiente' });
    expect(await a.cambioDesde(antes)).toEqual({ puente: 50_000, proveedores: -50_000 });

    await a.recibirYAplicar();
    expect(await a.cambioDesde(antes)).toEqual({ enProceso: 50_000, proveedores: -50_000 });

    await a.pagarConLoGuardado(compra);
    expect(await a.cambioDesde(antes)).toEqual({ enProceso: 50_000, guardado: -50_000 });
  });
});

describe('comprar con recibo sin FEL fiado', () => {
  it('la deuda espera, la siembra ya carga el costo y al pagar después queda saldada', async () => {
    const antes = await a.saldos();
    const compra = await a.anotarRecibo('R-20261211');
    await a.recibirYAplicar();
    expect(await a.cambioDesde(antes)).toEqual({ enProceso: 50_000, proveedores: -50_000 });

    await a.viajar('2026-12-20');
    expect(await a.documento(compra)).toMatchObject({ estado: 'pendiente' });
    await a.pagarConLoGuardado(compra);

    expect(await a.cambioDesde(antes)).toEqual({ enProceso: 50_000, guardado: -50_000 });
  });
});

describe('nada se cuenta dos veces', () => {
  it('la siembra carga Q500 por compra, la bodega queda vacía y no hay nada por asignar ni por recibir', async () => {
    const costos = await a.consultar(`/api/cultivos/ciclos/${a.cicloId}/costos`);

    expect(costos.filas.map(({ origen, monto }: { origen: string; monto: string }) => [origen, monto])).toEqual([
      ['insumos', '500.00'],
      ['insumos', '500.00'],
    ]);
    expect(costos.costoReal).toBe('1000.00');
    expect(await a.existencia()).toMatchObject({ saldoCantidad: '0.0000', saldoValor: '0.00' });
    expect((await a.consultar('/api/inventarios/por-recibir')).lineas).toEqual([]);
    expect(await a.porAsignar()).toMatchObject({ lineas: [], movimientos: [] });
  });

  it('cada paso tiene su partida, sin gasto ni IVA, sin hechos con error', async () => {
    expect(await a.saldoDe('gasto')).toBe(0);
    expect(await a.saldoDe('iva')).toBe(0);
    expect(await a.saldoDe('paraPagos')).toBe(0);
    expect(await a.hechosConError()).toEqual([]);
  });
});
