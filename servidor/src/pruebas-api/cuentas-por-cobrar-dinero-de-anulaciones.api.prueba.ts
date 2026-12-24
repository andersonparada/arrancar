/**
 * CXC-DG-A, al anular una venta sin caja: el efectivo devuelto baja el dinero guardado aunque el pago entrara por
 * transferencia y dejara recibo, y «No se cobró» no lo autoriza quien cobró un pago sin recibo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { AUTORIZACIONES, fijarTopeDeCobroDirecto, P, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  anular,
  crearPersona,
  darCaja,
  deCien,
  funciones,
  nuevoCliente,
  partesDeLaVenta,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let transferenciaId: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'DineroDeAnulaciones');
  await funciones(e.cuenta.empresaId, { caja: false });
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 100_000);
  const medios = (await e.dueno.get(`/api/${P}/medios-de-pago`)).cuerpo as { id: string; claveDeSistema: string }[];
  transferenciaId = medios.find((medio) => medio.claveDeSistema === 'transferencia')!.id;
});

/** Los «Valores por depositar» del reporte: sin Bancos no hay depósitos, pero el dinero guardado se lleva igual. */
async function guardado(): Promise<number> {
  const rango = `desde=${HOY}&hasta=${HOY}`;
  const reporte = await e.dueno.get(`/api/${P}/reportes/cobrado-sin-caja-ni-banco?${rango}`);
  expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
  return Number(reporte.cuerpo.valoresPorDepositar);
}

const venderSinCaja = (monto: string, cambios: Record<string, unknown> = {}) =>
  vender(e, deCien(e, monto, { cajaId: e.cajaDirectaId, ...cambios }));

const porTransferencia = (monto: string) => ({ pagos: [{ medioId: transferenciaId, monto, referencia: 'T-1' }] });

async function anularDevolviendo(venta: { id: string; total: string }, devueltoCon: string) {
  const partes = await partesDeLaVenta(venta.id, { devueltoCon, referencia: undefined });
  const respuesta = await anular(e, venta, {
    cajaId: e.cajaDirectaId,
    solicita: e.dueno,
    cambios: { devolucion: { partes, ...(devueltoCon === 'no_se_cobro' ? {} : { recibio: 'Cliente' }) } },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const recibosDe = (ventaId: string) =>
  comoPropietario('select id from cuentas_por_cobrar.cobros where venta_id = $1', [ventaId]);

describe('el efectivo que sale al anular una venta pagada por transferencia', () => {
  const casos = [
    { caso: 'de contado, sin recibo', recibos: 0, venta: async () => venderSinCaja('', porTransferencia('100.00')) },
    {
      caso: 'con pago inicial y resto fiado, con recibo',
      recibos: 1,
      venta: async () =>
        venderSinCaja('', {
          ...porTransferencia('40.00'),
          ...{ condicion: 'mixto', clienteId: await nuevoCliente(e, 'Fiado') },
        }),
    },
    {
      caso: 'con anticipo de un pedido, con recibo',
      recibos: 1,
      venta: async () => venderSinCaja('', pedidoCon(await nuevoCliente(e, 'Anticipo'), porTransferencia('40.00'))),
    },
  ];

  it.each(casos)('$caso: baja lo devuelto', async ({ venta: registrar, recibos }) => {
    await venderSinCaja('100.00');
    const antes = await guardado();
    const venta = await registrar();
    expect(await recibosDe(venta.id)).toHaveLength(recibos);
    expect(await guardado()).toBe(antes);

    await anularDevolviendo(venta, 'efectivo');

    expect(await guardado()).toBe(antes - (recibos ? 40 : 100));
  });

  it('con «No se cobró» no sale efectivo que no había entrado', async () => {
    const antes = await guardado();
    const venta = await venderSinCaja('', pedidoCon(await nuevoCliente(e, 'Nunca'), porTransferencia('40.00')));

    await anularDevolviendo(venta, 'no_se_cobro');

    expect(await guardado()).toBe(antes);
  });
});

describe('«No se cobró» con un pago que no dejó recibo', () => {
  it('no lo autoriza quien cobró al entregar, lo pida esa persona u otra', async () => {
    const entrega = await crearPersona(entorno, e, {
      nombres: 'Beto',
      permisos: [
        'ventas.crear',
        'ventas.ver',
        'ventas.vender-control',
        'ventas.anular',
        'cajas.ver',
        'ventas.vender-sin-turno',
      ],
    });
    await darCaja(entorno, e, { usuarioId: entrega.id, cajaIds: [e.cajaDirectaId] });
    const sinAnticipo = pedidoCon(await nuevoCliente(e, 'Entregado'), { anticipo: undefined });
    const pedido = await venderSinCaja('', sinAnticipo);
    const entregado = await entrega.cliente.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '100.00' }],
    });
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(await recibosDe(pedido.id)).toHaveLength(0);
    const partes = await partesDeLaVenta(pedido.id, { devueltoCon: 'no_se_cobro' });
    const autorizaBeto = (solicita: typeof e.dueno) =>
      solicita.post(AUTORIZACIONES, {
        ...{ cajaId: e.cajaDirectaId, accion: 'anular_venta', usuario: entrega.usuario },
        contrasena: CONTRASENA_DE_PRUEBA,
        anulacionDeVenta: { ventaId: pedido.id, motivo: 'No pagó', mercaderia: null, devolucion: { partes } },
      });

    const propia = await autorizaBeto(entrega.cliente);
    const ajena = await autorizaBeto(e.dueno);

    expect(propia.cuerpo.error?.codigo).toBe('autorizador_cobro_el_dinero');
    expect(ajena.cuerpo.error?.codigo).toBe('autorizador_cobro_el_dinero');
  });
});
