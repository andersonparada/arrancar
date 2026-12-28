/**
 * VCJ-8, puntos 15 y 24: el límite de crédito con sus cifras (Q500.00, saldo de Q450.00 y venta de Q100.00), al vender y
 * al entregar, y lo que pasa con el crédito o la cartera apagados.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  deCien,
  funciones,
  nuevoCliente,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'LimitesDeCredito');
});

async function alExceder(valor: 'avisar' | 'bloquear') {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${P}.credito.al_exceder_limite`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  expect(cambio.estado).toBe(204);
}

const limitar = (clienteId: string, limite: number) =>
  comoPropietario(
    `insert into cuentas_por_cobrar.condiciones_de_credito (empresa_id, cuenta_id, cliente_id, limite_de_credito)
     values ($1, $2, $3, $4)`,
    [e.cuenta.empresaId, e.cuenta.cuentaId, clienteId, limite],
  );

const fiar = (clienteId: string, unidades: string) =>
  vender(e, {
    ...{ clienteId, condicion: 'credito', pagos: [] },
    lineas: [{ productoId: e.productos.corte, cantidad: unidades }],
  });

const saldo = async (clienteId: string) =>
  (await e.dueno.get(`/api/${P}/pagos/clientes/${clienteId}/cargos`)).cuerpo.saldo;

/** Un cliente con límite de Q500.00 que ya debe Q450.00. */
async function alBorde(nombre: string) {
  const clienteId = await nuevoCliente(e, nombre);
  await limitar(clienteId, 500);
  await fiar(clienteId, '9');
  return clienteId;
}

const mixtaDe = (clienteId: string, pago: string) => ventaDe(e, deCien(e, pago, { clienteId, condicion: 'mixto' }));

describe('límite de Q500.00, saldo de Q450.00 y venta de Q100.00', () => {
  it.each([
    ['60.00', 201, '490.00'],
    ['50.00', 201, '500.00'],
    ['40.00', 422, '450.00'],
  ])('en «bloquear», con un pago de Q%s responde %i y el saldo queda en Q%s', async (pago, estado, queda) => {
    await alExceder('bloquear');
    const clienteId = await alBorde(`Borde ${pago.slice(0, 2)}`);

    const venta = await e.dueno.post(VENTAS, mixtaDe(clienteId, pago));

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(estado);
    expect(await saldo(clienteId)).toBe(queda);
  });

  it('en «avisar» vende y avisa', async () => {
    await alExceder('avisar');
    const clienteId = await alBorde('Borde Aviso');

    const venta = await e.dueno.post(VENTAS, mixtaDe(clienteId, '40.00'));

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(venta.cuerpo.avisos.join(' ')).toContain('límite');
    expect(await saldo(clienteId)).toBe('510.00');
  });

  it('dos fiados a la vez cerca del límite: pasa uno solo', async () => {
    await alExceder('bloquear');
    const clienteId = await alBorde('Borde Doble');
    const unCorte = () => e.dueno.post(VENTAS, ventaDe(e, { clienteId, condicion: 'credito', pagos: [] }));

    const respuestas = await Promise.all([unCorte(), unCorte()]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(await saldo(clienteId)).toBe('500.00');
  });

  it('el mismo fiado enviado dos veces a la vez: responde la misma venta y no un rechazo', async () => {
    await alExceder('bloquear');
    const clienteId = await alBorde('Borde Repetido');
    const cuerpo = ventaDe(e, { clienteId, condicion: 'credito', pagos: [] });

    const respuestas = await Promise.all([1, 2, 3].map(() => e.dueno.post(VENTAS, cuerpo)));

    expect(respuestas.map((r) => r.estado)).toEqual([201, 201, 201]);
    expect(new Set(respuestas.map((r) => r.cuerpo.id)).size).toBe(1);
    expect(await saldo(clienteId)).toBe('500.00');
  });

  it('un pedido solo avisa al tomarlo y se decide al entregarlo', async () => {
    await alExceder('bloquear');
    const clienteId = await nuevoCliente(e, 'Limite Al Entregar');
    await limitar(clienteId, 10);

    const pedido = await vender(e, deCien(e, '', pedidoCon(clienteId, { condicion: 'credito', anticipo: undefined })));
    const entrega = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, { pagos: [] });

    expect(pedido.avisos.join(' ')).toContain('límite');
    expect(entrega.cuerpo.error.codigo).toBe('limite_de_credito_excedido');
  });
});

describe('con el crédito o la cartera apagados', () => {
  it('no se fía, y un pedido mixto pagado completo sí se entrega', async () => {
    const clienteId = await nuevoCliente(e, 'Credito Apagado');
    const pedido = await vender(e, deCien(e, '40.00', pedidoCon(clienteId, { condicion: 'mixto' })));
    await funciones(e.cuenta.empresaId, { credito: false });

    const fiado = await e.dueno.post(VENTAS, ventaDe(e, { clienteId, condicion: 'credito', pagos: [] }));
    const entrega = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '60.00' }],
    });

    await funciones(e.cuenta.empresaId, { credito: true });
    expect(fiado.cuerpo.error.codigo).toBe('credito_no_disponible');
    expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);
    expect(await saldo(clienteId)).toBe('0.00');
  });

  it('sin cartera no se fía ni se toma un pedido con anticipo', async () => {
    const clienteId = await nuevoCliente(e, 'Cartera Apagada');
    await funciones(e.cuenta.empresaId, { cartera: false, credito: false });

    const fiado = await e.dueno.post(VENTAS, ventaDe(e, { clienteId, condicion: 'credito', pagos: [] }));
    const anticipado = await e.dueno.post(VENTAS, ventaDe(e, deCien(e, '40.00', pedidoCon(clienteId))));

    await funciones(e.cuenta.empresaId, { cartera: true, credito: true });
    expect([fiado.cuerpo.error.codigo, anticipado.cuerpo.error.codigo]).toEqual([
      'credito_no_disponible',
      'credito_no_disponible',
    ]);
  });
});
