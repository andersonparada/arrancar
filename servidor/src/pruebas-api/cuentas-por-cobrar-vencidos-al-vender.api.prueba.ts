/** VCJ-6, puntos 3 y 4: un lote vencido sale completo, con otra persona y solo lo que ella autorizó. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  articuloConLotes,
  AYER,
  enElLote,
  permitirVencidos,
  rastrosDeVencido,
  ventaDelLote,
} from './soporte/escenario-de-lotes-a-la-venta.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  articuloALaVenta,
  autorizarVencido,
  estados,
  ingresar,
  prepararDescarga,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = { motivoDeLoteVencido: 'alimento_para_animales' };
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'VencidosAlVender');
  await permitirVencidos(entorno, e.cuenta.empresaId);
});

/** Un lote vencido con existencia, una venta de ese lote y la autorización de exactamente esa venta. */
async function ventaAutorizada(cantidad = 2, existencia = 10) {
  const articulo = await articuloConLotes(e);
  const loteId = await articulo.lote(AYER, existencia);
  const venta = ventaDelLote(e, { productoId: articulo.productoId, loteId, cantidad });
  const pedido = autorizacionDe(venta, MOTIVO);
  const autorizacion = await autorizarVencido(e, pedido);
  expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
  const autorizada = { ...venta, ...MOTIVO, autorizacionDeLoteVencidoId: autorizacion.cuerpo.autorizacionId };
  return { ...articulo, loteId, venta, autorizada };
}

const autorizacionDe = (venta: ReturnType<typeof ventaDelLote>, motivo: Record<string, unknown>) => ({
  tipo: 'venta',
  cajaId: venta.cajaId,
  claveDeIdempotencia: venta.claveDeIdempotencia,
  lineas: venta.lineas,
  ...motivo,
});

const vender = (venta: Record<string, unknown>) => e.vendedor.post(VENTAS, venta);
const codigoDe = async (venta: Record<string, unknown>) => (await vender(venta)).cuerpo.error?.codigo;

describe('vender un lote vencido en el mostrador con «autorizar»', () => {
  it('sin autorización o sin motivo se rechaza', async () => {
    const { venta, autorizada } = await ventaAutorizada();

    expect(await codigoDe(venta)).toBe('autorizacion_de_lote_vencido_requerida');
    expect(await codigoDe({ ...autorizada, motivoDeLoteVencido: null })).toBe('falta_motivo_de_lote_vencido');
    const sinMotivo = await autorizarVencido(e, autorizacionDe(venta, {}));
    expect(sinMotivo.cuerpo.error.codigo).toBe('falta_motivo_de_lote_vencido');
  });

  it('con la correcta sale, queda quién vendió y quién autorizó, y no sirve otra vez ni para otra venta', async () => {
    const { autorizada, loteId } = await ventaAutorizada();

    const vendida = await vender(autorizada);
    const otra = await codigoDe({ ...autorizada, claveDeIdempotencia: randomUUID() });

    expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
    expect(otra).toBe('autorizacion_invalida');
    expect(await enElLote(loteId)).toBe(8);
    const [rastro] = await rastrosDeVencido(vendida.cuerpo.id);
    expect(rastro!.motivo).toContain('animales');
    expect(rastro!.anterior.loteVencido).toMatchObject({ autorizadoPor: e.encargadoId, vendidoPor: e.vendedorId });
  });

  it('no sirve si cambia el lote, la cantidad, el cliente o el motivo', async () => {
    const { autorizada, lote, productoId, loteId } = await ventaAutorizada();
    const otroLote = await lote(AYER, 10);
    const { clienteId } = await registrarCliente(e.cuenta, 'Granja del vencido');
    await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
      e.cuenta.empresaId,
    ]);
    const cambiada = (linea: { loteId: string; cantidad: number }) => {
      const { lineas, pagos } = ventaDelLote(e, { productoId, ...linea });
      return { ...autorizada, lineas, pagos };
    };

    const codigos = [
      await codigoDe(cambiada({ loteId: otroLote, cantidad: 2 })),
      await codigoDe(cambiada({ loteId, cantidad: 3 })),
      await codigoDe({ ...autorizada, clienteId }),
      await codigoDe({ ...autorizada, motivoDeLoteVencido: 'reciclaje' }),
    ];

    expect(codigos).toEqual(Array(4).fill('autorizacion_invalida'));
    expect((await vender(autorizada)).estado).toBe(201);
  });

  it('no sirve si cambió el monto', async () => {
    const { autorizada, productoId } = await ventaAutorizada();
    await comoPropietario('update cuentas_por_cobrar.productos set precio = 12 where id = $1', [productoId]);
    const pagos = [{ medioId: e.medios.efectivo, monto: '24.00' }];

    expect(await codigoDe({ ...autorizada, pagos })).toBe('autorizacion_invalida');
  });
});

describe('un lote vencido que no alcanza', () => {
  it('rechaza la venta completa sin gastar la autorización ni decir que salió', async () => {
    const { autorizada, loteId } = await ventaAutorizada(3, 3);
    await comoPropietario('update inventarios.existencias set cantidad = 1 where lote_id = $1', [loteId]);

    const rechazada = await codigoDe(autorizada);
    await comoPropietario('update inventarios.existencias set cantidad = 3 where lote_id = $1', [loteId]);
    const despues = await vender(autorizada);

    expect(rechazada).toBe('lote_vencido_insuficiente');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
    expect(await rastrosDeVencido(despues.cuerpo.id)).toHaveLength(1);
  });

  it('las demás líneas sin existencia sí quedan por descargar', async () => {
    const vencido = await articuloConLotes(e);
    const loteId = await vencido.lote(AYER, 5);
    const sinExistencia = await articuloALaVenta(e, 0);
    const venta = ventaDelLote(e, { productoId: vencido.productoId, loteId, cantidad: 2 });
    venta.lineas.push({ productoId: sinExistencia.productoId, cantidad: '1' } as (typeof venta.lineas)[number]);
    venta.pagos = [{ medioId: e.medios.efectivo, monto: '30.00' }];
    const autorizacion = await autorizarVencido(e, autorizacionDe(venta, MOTIVO));

    const vendida = await vender({
      ...venta,
      ...MOTIVO,
      autorizacionDeLoteVencidoId: autorizacion.cuerpo.autorizacionId,
    });

    expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
    expect(estados(vendida.cuerpo)).toEqual(['hecha', 'pendiente']);
  });
});

describe('un lote vencido al entregar un pedido', () => {
  it('si no alcanza se rechaza y el pedido sigue pendiente; autorizado y completo, se entrega', async () => {
    await comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
      [e.cuenta.empresaId],
    );
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido con vencido');
    const { articuloId, productoId, lote } = await articuloConLotes(e);
    const loteId = await lote(AYER, 1);
    const venta = ventaDelLote(e, { productoId, loteId, cantidad: 2 });
    const pedido = await vender({
      ...venta,
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega' },
      anticipo: { naturaleza: 'bien' },
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const lotes = [{ lineaId: pedido.cuerpo.lineas[0].id as string, loteId }];
    const entregar = (cambios: Record<string, unknown> = {}) =>
      e.vendedor.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, { pagos: [], lotes, ...cambios });
    const autorizar = () => autorizarVencido(e, { tipo: 'entrega', ventaId: pedido.cuerpo.id, lotes, ...MOTIVO });

    const insuficiente = await entregar(MOTIVO);
    await ingresar(e, { articuloId, cantidad: 1, loteId });
    const sinAutorizar = await entregar();
    const autorizacion = await autorizar();
    const entregada = await entregar({
      ...MOTIVO,
      autorizacionDeLoteVencidoId: autorizacion.cuerpo.autorizacionId,
    });

    expect(insuficiente.cuerpo.error.codigo).toBe('lote_vencido_insuficiente');
    expect(sinAutorizar.cuerpo.error.codigo).toBe('autorizacion_de_lote_vencido_requerida');
    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
    expect(await rastrosDeVencido(pedido.cuerpo.id)).toHaveLength(1);
    expect(await enElLote(loteId)).toBe(0);
  });
});
