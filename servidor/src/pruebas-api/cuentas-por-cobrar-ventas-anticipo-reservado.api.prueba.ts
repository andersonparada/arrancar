/**
 * VCJ-8, puntos 9, 15-10 y 30-c: el anticipo de un pedido sin entregar no se aplica a otra deuda, no se cruza, no se
 * devuelve y su recibo no se anula solo; al entregar termina la reserva y al anular el pedido se devuelve.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { autorizarVenta, P, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  anular,
  crearPersona,
  deCien,
  nuevoCliente,
  PAGOS,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const RUTA = `/api/${P}`;
const entorno = usarEntornoApi();
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'AnticipoReservado');
});

async function reservado(nombre: string, monto = '40.00') {
  const clienteId = await nuevoCliente(e, nombre);
  const pedido = await vender(e, deCien(e, monto, pedidoCon(clienteId)));
  await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
  const [recibo] = (await e.dueno.get(`${VENTAS}/${pedido.id}/recibos`)).cuerpo;
  const [cargo] = (await e.dueno.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo.cargos;
  return { clienteId, pedido, cobroId: recibo.cobroId as string, cargoId: cargo.id as string };
}

const aFavorDe = async (cobroId: string) =>
  (await e.dueno.get(`${RUTA}/cobros/${cobroId}`)).cuerpo.saldoAFavor as string;

describe('el anticipo de un pedido pendiente', () => {
  it('no se aplica, no se cruza, no se devuelve ni se anula solo su recibo, y sigue a favor', async () => {
    const { clienteId, cobroId, cargoId } = await reservado('Todo Cerrado');
    const autorizacionId = await autorizarVenta(e, {
      ...{ accion: 'anular_recibo', referencia: cobroId, montoEnCentavos: 4000 },
    });

    const aplicado = await e.dueno.post(`${RUTA}/cobros/${cobroId}/aplicar`, {
      aplicaciones: [{ cargoId, monto: '40.00' }],
    });
    const cruzado = await e.dueno.post(`${RUTA}/cobros/${cobroId}/cruzar`, {
      ...{ cargoId, monto: '40.00', motivo: 'Cruce' },
    });
    const devuelto = await e.dueno.post(`${RUTA}/devoluciones`, {
      ...{ clienteId, motivo: 'Desistió', medio: 'efectivo', recibidoPor: 'Juan' },
      origenes: [{ cobroId, monto: '40.00' }],
    });
    const anulado = await e.dueno.post(`${PAGOS}/${cobroId}/anular`, { motivo: 'Error', autorizacionId });

    expect([aplicado, cruzado, devuelto].map((r) => r.cuerpo.error?.codigo)).toEqual([
      'anticipo_reservado',
      'anticipo_reservado',
      'anticipo_reservado',
    ]);
    expect(anulado.cuerpo.error.codigo).toBe('recibo_de_una_venta');
    expect(await aFavorDe(cobroId)).toBe('40.00');
  });

  it('tampoco lo usa quien no tiene asignada la caja del pedido', async () => {
    const { cobroId, cargoId } = await reservado('Sin La Caja');
    const ajeno = await crearPersona(entorno, e, {
      nombres: 'Ajena',
      permisos: ['cobros.ver', 'cobros.aplicar'],
    });

    const respuesta = await ajeno.cliente.post(`${RUTA}/cobros/${cobroId}/aplicar`, {
      aplicaciones: [{ cargoId, monto: '40.00' }],
    });

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('anticipo_reservado');
  });

  it('al entregar va a su propio cargo y termina la reserva', async () => {
    const { pedido, cobroId, cargoId } = await reservado('Entrega Libre', '100.00');

    const entregada = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, { pagos: [] });
    const aplicado = await e.dueno.post(`${RUTA}/cobros/${cobroId}/aplicar`, {
      aplicaciones: [{ cargoId, monto: '10.00' }],
    });

    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
    // Cubrió su propio cargo entero: ya no responde que está reservado, sino que no le queda nada.
    expect(await aFavorDe(cobroId)).toBe('0.00');
    expect(aplicado.cuerpo.error.codigo).toBe('cobro_sin_saldo_a_favor');
  });

  it('al anular el pedido se devuelve y la reserva termina', async () => {
    const { pedido, cobroId } = await reservado('Anulado');

    const anulada = await anular(e, pedido);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await aFavorDe(cobroId)).toBe('0.00');
  });
});
