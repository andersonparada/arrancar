/**
 * VCJ-12 corta: la venta cobrada con recibo (un pedido con anticipo que se entrega y se termina de pagar de contado)
 * deja Clientes y Anticipos en cero, con el dinero en la caja y el ingreso una sola vez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';
import { deCien, nuevoCliente, pedidoCon, prepararVcj8, vender, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'PedidoContable', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
    'contabilidad',
  ]);
});

describe('el pedido con anticipo en la contabilidad', () => {
  it('termina con Clientes y Anticipos en cero', async () => {
    const cuentas = await iniciarContabilidadDeVentas(e.cuenta, [
      ['caja_de_ventas', null],
      ['clientes', null],
      ['anticipos_de_clientes', null],
      ['ingresos_por_ventas', null],
    ]);
    const clienteId = await nuevoCliente(e, 'Cliente Contable');
    const pedido = await vender(e, deCien(e, '40.00', pedidoCon(clienteId)));

    const entrega = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '60.00' }],
    });
    expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);

    expect(await saldoDeLaCuenta(cuentas.clientes)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.anticipos_de_clientes)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.caja_de_ventas)).toBe(10_000);
    expect(await saldoDeLaCuenta(cuentas.ingresos_por_ventas)).toBe(-10_000);
  });
});
