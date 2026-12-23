/** VCJ-8, punto 32: el superacceso no registra ventas ni entrega pedidos, cobre o no, y no deja rastro. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarTopeDeCobroDirecto, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import { deCien, nuevoCliente, pedidoCon, prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let clienteId: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'VentasDeSoporte');
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 10_000);
  clienteId = await nuevoCliente(e, 'De Soporte');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
});

const rastro = async () =>
  (
    await comoPropietario<Record<string, number>>(
      `select (select count(*)::int from cuentas_por_cobrar.ventas where empresa_id = $1) ventas,
          (select count(*)::int from cuentas_por_cobrar.ventas where empresa_id = $1 and entrega = 'pendiente') pendientes,
          (select count(*)::int from cuentas_por_cobrar.pagos_de_venta where empresa_id = $1) pagos,
          (select count(*)::int from cuentas_por_cobrar.cobros where empresa_id = $1) recibos,
          (select count(*)::int from cuentas_por_cobrar.documentos where empresa_id = $1) cargos,
          (select count(*)::int from core.registro_de_eventos where empresa_id = $1) eventos`,
      [e.cuenta.empresaId],
    )
  )[0]!;

const tomarPedido = async (monto: string, extra: Record<string, unknown>) => {
  const venta = ventaDe(e, deCien(e, monto, pedidoCon(clienteId, extra)));
  const respuesta = await e.dueno.post(VENTAS, venta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

async function soporteNoPuede(ruta: string, cuerpo: unknown) {
  const antes = await rastro();

  const respuesta = await entorno.soporte.post(ruta, cuerpo);

  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
  expect(respuesta.cuerpo.error.codigo).toBe('superacceso_no_vende');
  expect(await rastro()).toEqual(antes);
}

describe('el superacceso y los pedidos', () => {
  it('no toma un pedido sin anticipo', async () => {
    const venta = ventaDe(e, deCien(e, '', pedidoCon(clienteId, { anticipo: undefined })));

    await soporteNoPuede(VENTAS, venta);
  });

  it('no entrega ni cobra un pedido de contado; después el dueño lo entrega con lo mismo', async () => {
    const ventaId = await tomarPedido('', { anticipo: undefined });
    const cuerpo = { pagos: [{ medioId: e.medios.efectivo, monto: '100.00' }] };

    await soporteNoPuede(`${VENTAS}/${ventaId}/entregar`, cuerpo);

    const entregada = await e.dueno.post(`${VENTAS}/${ventaId}/entregar`, cuerpo);
    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBeLessThan(300);
  });

  it('no entrega un pedido ya pagado con el anticipo', async () => {
    const ventaId = await tomarPedido('100.00', {});

    await soporteNoPuede(`${VENTAS}/${ventaId}/entregar`, { pagos: [] });
  });
});
