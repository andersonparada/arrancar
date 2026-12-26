/** VCJ-6b: vender y entregar de varios lotes en una línea, combos con lotes y «El lote no está en la lista». */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  articuloConLotes,
  AYER,
  descargar,
  enElLote,
  lineaPendiente,
} from './soporte/escenario-de-lotes-a-la-venta.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  articuloALaVenta,
  crearProducto,
  estados,
  existenciaDe,
  prepararDescarga,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'VariosLotes');
});

/** Vende de contado una línea; el pago es lo que vale a Q10.00 la unidad, salvo que se diga otro. */
const vender = (linea: Record<string, unknown>, monto: string, cambios: Record<string, unknown> = {}) =>
  e.vendedor.post(VENTAS, ventaDe(e, { lineas: [linea], pagos: [{ medioId: e.medios.efectivo, monto }], ...cambios }));

async function dosLotesDeCinco() {
  const articulo = await articuloConLotes(e);
  const primero = await articulo.lote(null, 5);
  const segundo = await articulo.lote(null, 5);
  return { ...articulo, primero, segundo };
}

const tomas = ([primero, segundo]: string[], [a, b]: string[]) => [
  { loteId: primero, cantidad: a },
  { loteId: segundo, cantidad: b },
];

const movimientosDe = (lineaId: string) =>
  comoPropietario<{ lote_id: string; cantidad: string }>(
    `select lote_id, cantidad::text from inventarios.movimientos where linea_de_origen_id = $1 order by secuencia`,
    [lineaId],
  );

const lotesGuardados = (lineaId: string) =>
  comoPropietario<{ lote_id: string }>(
    `select lote_id from cuentas_por_cobrar.lotes_de_linea_de_venta where linea_id = $1`,
    [lineaId],
  );

const fijarSinExistencia = async (valor: string) => {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${P}.inventario.sin_existencia`, {
    nivel: 'empresa',
    valor,
  });
  expect(cambio.estado).toBe(204);
};

describe('una línea de varios lotes al vender', () => {
  it('sale en una sola línea, un renglón por lote, y cada movimiento recuerda la línea', async () => {
    const { productoId, primero, segundo } = await dosLotesDeCinco();

    const venta = await vender({ productoId, cantidad: '8', lotes: tomas([primero, segundo], ['5', '3']) }, '80.00');

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(venta.cuerpo.lineas).toHaveLength(1);
    expect(estados(venta.cuerpo)).toEqual(['hecha']);
    const lineaId = venta.cuerpo.lineas[0].id as string;
    expect([await enElLote(primero), await enElLote(segundo)]).toEqual([0, 2]);
    expect(await movimientosDe(lineaId)).toEqual([
      { lote_id: primero, cantidad: '-5.0000' },
      { lote_id: segundo, cantidad: '-3.0000' },
    ]);
    expect(await lotesGuardados(lineaId)).toHaveLength(2);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('el servidor no reparte: exige la suma exacta y no admite lote y reparto a la vez', async () => {
    const { productoId, primero, segundo } = await dosLotesDeCinco();

    const corta = await vender({ productoId, cantidad: '8', lotes: tomas([primero, segundo], ['5', '2']) }, '80.00');
    const doble = await vender(
      { productoId, cantidad: '2', loteId: primero, lotes: [{ loteId: primero, cantidad: '2' }] },
      '20.00',
    );

    expect(corta.cuerpo.error.codigo).toBe('reparto_de_lotes_incorrecto');
    expect(doble.cuerpo.error.codigo).toBe('venta_invalida');
    expect(await enElLote(primero)).toBe(5);
  });

  it('si un lote no alcanza, la línea entera queda por descargar y no sale a medias', async () => {
    const { productoId, lote } = await articuloConLotes(e);
    const primero = await lote(null, 5);
    const segundo = await lote(null, 1);

    const venta = await vender({ productoId, cantidad: '8', lotes: tomas([primero, segundo], ['5', '3']) }, '80.00');

    expect(estados(venta.cuerpo)).toEqual(['pendiente']);
    expect([await enElLote(primero), await enElLote(segundo)]).toEqual([5, 1]);
    const pendiente = await lineaPendiente(e, venta.cuerpo.id);
    expect(pendiente).toMatchObject({
      lotesVendidos: expect.arrayContaining([{ loteId: segundo, cantidad: '3.0000' }]),
    });
  });
});

describe('un combo con artículos que llevan lote', () => {
  it('cada componente sale de sus lotes; sin decirlos se rechaza', async () => {
    const { articuloId, productoId, primero, segundo } = await dosLotesDeCinco();
    const pan = await articuloALaVenta(e, 10);
    const componentes = [
      { productoId, cantidad: '3' },
      { productoId: pan.productoId, cantidad: '1' },
    ];
    const combo = await crearProducto(e, { tipo: 'combo', precio: '40.00', componentes });
    const lotes = [
      { productoId, loteId: primero, cantidad: '5' },
      { productoId, loteId: segundo, cantidad: '1' },
    ];

    const sinLotes = await vender({ productoId: combo, cantidad: '2' }, '80.00');
    const venta = await vender({ productoId: combo, cantidad: '2', lotes }, '80.00');

    expect(sinLotes.cuerpo.error.codigo).toBe('lote_obligatorio');
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(estados(venta.cuerpo)).toEqual(['no_aplica', 'hecha', 'hecha']);
    expect([await existenciaDe(articuloId), await existenciaDe(pan.articuloId)]).toEqual([4, 8]);
  });
});

describe('el lote no está en la lista', () => {
  it('deja la línea por descargar, con otros lotes o sin ninguno, y se elige en la bandeja', async () => {
    const conOtros = await dosLotesDeCinco();
    const sinLotes = await articuloConLotes(e);
    const porRegistrar = (productoId: string) =>
      vender({ productoId, cantidad: '2', lotesPorRegistrar: [productoId] }, '20.00');

    const una = await porRegistrar(conOtros.productoId);
    const otra = await porRegistrar(sinLotes.productoId);

    expect(estados(una.cuerpo), JSON.stringify(una.cuerpo)).toEqual(['pendiente']);
    expect(estados(otra.cuerpo)).toEqual(['pendiente']);
    expect(await existenciaDe(conOtros.articuloId)).toBe(10);
    const { lineaId } = await lineaPendiente(e, otra.cuerpo.id);
    expect(await lotesGuardados(lineaId)).toEqual([]);
    const cosecha = await sinLotes.lote(null, 2);
    const hecha = await descargar(e, [{ lineaId, lotes: [{ loteId: cosecha, cantidad: '2' }] }]);
    expect(hecha, JSON.stringify(hecha)).toMatchObject([{ descargada: true }]);
    expect(await movimientosDe(lineaId)).toHaveLength(1);
  });

  it('no se ofrece si solo quedan vencidos ni cuando la empresa bloquea', async () => {
    const { productoId, lote } = await articuloConLotes(e);
    await lote(AYER, 5);
    const linea = { productoId, cantidad: '2', lotesPorRegistrar: [productoId] };

    const vencidos = await vender(linea, '20.00');
    await lote(null, 5);
    await fijarSinExistencia('bloquear');
    const bloqueada = await vender(linea, '20.00');
    await fijarSinExistencia('descarga_pendiente');

    expect(vencidos.cuerpo.error.codigo).toBe('solo_quedan_lotes_vencidos');
    expect(bloqueada.cuerpo.error.codigo).toBe('lote_por_registrar_no_admitido');
  });
});

describe('entregar un pedido de varios lotes', () => {
  async function pedidoDe(productos: { productoId: string; cantidad: string }[], monto: string) {
    const { clienteId } = await registrarCliente(e.cuenta, `Pedido ${monto}-${productos.length}`);
    const respuesta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega', anticipo: { naturaleza: 'bien' } },
        lineas: productos,
        pagos: [{ medioId: e.medios.efectivo, monto }],
      }),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo as { id: string; lineas: { id: string }[] };
  }

  it('reparte una línea entre lotes y deja otra para elegir su lote después', async () => {
    const repartida = await dosLotesDeCinco();
    const nueva = await articuloConLotes(e);
    const productos = [
      { productoId: repartida.productoId, cantidad: '8' },
      { productoId: nueva.productoId, cantidad: '1' },
    ];
    const pedido = await pedidoDe(productos, '90.00');
    const [una, otra] = pedido.lineas.map((linea) => linea.id);

    const entrega = await e.vendedor.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [],
      lotes: tomas([repartida.primero, repartida.segundo], ['5', '3']).map((toma) => ({ lineaId: una, ...toma })),
      lotesPorRegistrar: [otra],
    });

    expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);
    expect(estados(entrega.cuerpo)).toEqual(['hecha', 'pendiente']);
    expect([await enElLote(repartida.primero), await enElLote(repartida.segundo)]).toEqual([0, 2]);
    expect(await movimientosDe(una!)).toHaveLength(2);
  });
});
