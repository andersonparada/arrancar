import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  autorizarVenta,
  P,
  prepararVentas,
  VENTAS,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let clienteId: string;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasEntregadas');
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  clienteId = (await registrarCliente(e.cuenta, 'Pedido Entregado')).clienteId;
});

const pedir = async () => {
  const pedido = await e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      clienteId,
      entrega: 'pendiente',
      motivoDeControl: 'pedido_sin_entrega',
      pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
      anticipo: { naturaleza: 'bien' },
    }),
  );
  expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
  return pedido.cuerpo as { id: string };
};

const entregar = (ventaId: string) =>
  e.vendedor.post(`${VENTAS}/${ventaId}/entregar`, { pagos: [{ medioId: e.medios.efectivo, monto: '40.00' }] });

const recibosDe = async (ventaId: string) =>
  comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.cobros where venta_id = $1 order by creado_en, numero',
    [ventaId],
  );

const recibo = async (cobroId: string) => (await e.cuenta.propietario.get(`/api/${P}/cobros/${cobroId}/recibo`)).cuerpo;

const saldoAFavor = async () =>
  (await e.cuenta.propietario.get(`/api/${P}/clientes/${clienteId}/saldo-a-favor`)).cuerpo;

const admitirCredito = () =>
  comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [e.formaId]);

describe('el pedido con anticipo (§24.3 y §24.5)', () => {
  it('guarda el anticipo para el pedido y su recibo se reimprime igual después de entregar', async () => {
    const pedido = await pedir();
    const [anticipo] = await recibosDe(pedido.id);
    const antes = await recibo(anticipo!.id);
    const guardado = await saldoAFavor();

    expect(antes).toMatchObject({ esAnticipo: true, saldoAFavor: '10.00', aplicaciones: [] });
    expect(guardado.recibos).toEqual([
      expect.objectContaining({ cobroId: anticipo!.id, reservadoPara: expect.any(String) }),
    ]);

    const entregada = await entregar(pedido.id);

    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
    expect(await recibo(anticipo!.id)).toEqual(antes);
    expect((await saldoAFavor()).recibos).toEqual([]);
  });

  it('el recibo de una venta mixta imprime lo que abonó al nacer', async () => {
    await admitirCredito();
    const venta = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, { clienteId, condicion: 'mixto', pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }] }),
    );
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const [cobro] = await recibosDe(venta.cuerpo.id);

    expect(await recibo(cobro!.id)).toMatchObject({
      ...{ esAnticipo: false, saldoAFavor: '0.00' },
      aplicaciones: [expect.objectContaining({ monto: '20.00' })],
    });
  });

  it('dos entregas a la vez entregan una sola', async () => {
    const pedido = await pedir();

    const respuestas = await Promise.all([entregar(pedido.id), entregar(pedido.id)]);

    expect(respuestas.filter((r) => r.estado === 200)).toHaveLength(1);
    expect(respuestas.find((r) => r.estado !== 200)!.cuerpo.error.codigo).toBe('pedido_no_entregable');
    expect(await recibosDe(pedido.id)).toHaveLength(2);
  });

  it('con los pedidos deshabilitados no se toman', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const clave = `/api/configuracion/${P}.pedidos.habilitados`;
    expect((await entorno.soporte.put(clave, { nivel: 'empresa', valor: false })).estado).toBe(204);

    const rechazado = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        clienteId,
        entrega: 'pendiente',
        motivoDeControl: 'pedido_sin_entrega',
        pagos: [],
        condicion: 'credito',
      }),
    );

    expect(rechazado.cuerpo.error.codigo).toBe('pedidos_deshabilitados');
    await entorno.soporte.put(clave, { nivel: 'empresa', valor: true });
  });
});

describe('anular mientras se cobra (una fiada en dos transacciones)', () => {
  it('gana una sola: o queda abonada y vigente, o queda anulada sin el abono', async () => {
    await admitirCredito();
    const fiada = await e.cuenta.propietario.post(VENTAS, ventaDe(e, { clienteId, condicion: 'credito', pagos: [] }));
    expect(fiada.estado, JSON.stringify(fiada.cuerpo)).toBe(201);
    const [cargo] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.documentos where venta_id = $1',
      [fiada.cuerpo.id],
    );
    const autorizacionId = await autorizarVenta(e, {
      ...{ accion: 'anular_venta', referencia: fiada.cuerpo.id, montoEnCentavos: 5000 },
    });

    const [anulacion, pago] = await Promise.all([
      e.vendedor.post(`${VENTAS}/${fiada.cuerpo.id}/anular`, { motivo: 'Error', autorizacionId }),
      e.cuenta.propietario.post(`/api/${P}/pagos`, {
        ...{ turnoId: e.turnoId, clienteId, medioId: e.medios.efectivo, monto: '50.00' },
        ...{ aplicaciones: [{ cargoId: cargo!.id, monto: '50.00' }], claveDeIdempotencia: randomUUID() },
      }),
    ]);

    const exitos = [anulacion.estado === 200, pago.estado === 201].filter(Boolean);
    expect(exitos, JSON.stringify([anulacion.cuerpo, pago.cuerpo])).toHaveLength(1);
    expect([anulacion.estado, pago.estado]).not.toContain(500);
  });
});
