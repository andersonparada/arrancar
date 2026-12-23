/**
 * VCJ-7: lo que los reportes toman de la descarga de cada línea: el costo de su propia salida (también si salió desde
 * «Por descargar» o la venta se anuló después), los lotes vencidos autorizados y lo anulado que nunca salió.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  articuloConLotes,
  AYER,
  descargar,
  lineaPendiente,
  permitirVencidos,
} from './soporte/escenario-de-lotes-a-la-venta.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  anular,
  articuloALaVenta,
  autorizarVencido,
  crearProducto,
  darPermiso,
  estados,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const REPORTES = `/api/${P}/reportes`;
const MOTIVO = { motivoDeLoteVencido: 'reciclaje' };

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Reportesdescarga');
  // Con PEPS cada salida del mismo día se queda con el costo de su capa.
  const metodo = await e.cuenta.propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' });
  expect(metodo.estado, JSON.stringify(metodo.cuerpo)).toBe(200);
  await permitirVencidos(entorno, e.cuenta.empresaId);
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
});

type Fila = Record<string, unknown>;

async function reporte(nombre: string, dia = HOY, quien = e.cuenta.propietario) {
  const respuesta = await quien.get(`${REPORTES}/${nombre}?desde=${dia}&hasta=${dia}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { secciones: { clave: string; filas: Fila[] }[]; totales: Record<string, string>[] };
}

const filasDe = async (nombre: string, seccion: string, dia = HOY) =>
  (await reporte(nombre, dia)).secciones.find(({ clave }) => clave === seccion)!.filas;

const nombreDe = async (productoId: string) =>
  (
    await comoPropietario<{ nombre: string }>('select nombre from cuentas_por_cobrar.productos where id = $1', [
      productoId,
    ])
  )[0]!.nombre;

/** Lo que Inventarios le puso a la salida con la que salió esa línea. */
const costoDeSuSalida = async (ventaId: string, orden: number) => {
  const [fila] = await comoPropietario<{ costo: string }>(
    `select (-sum(m.costo_total))::numeric(14,2)::text as costo from cuentas_por_cobrar.lineas_de_venta l
       join inventarios.movimientos m on m.documento_id = l.documento_de_inventario_id and m.articulo_id = l.articulo_id
      where l.venta_id = $1 and l.orden = $2 and m.tipo = 'salida'`,
    [ventaId, orden],
  );
  return fila!.costo;
};

/** Vende con lote vencido lo que se indica; las demás líneas van como se pidan. */
async function venderConVencido(lineas: Fila[]) {
  const venta = ventaDe(e, {
    lineas,
    pagos: [{ medioId: e.medios.efectivo, monto: `${lineas.length * 20}.00` }],
  });
  const autorizacion = await autorizarVencido(e, { tipo: 'venta', ...venta, ...MOTIVO });
  expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
  const respuesta = await e.vendedor.post(VENTAS, {
    ...venta,
    ...MOTIVO,
    autorizacionDeLoteVencidoId: autorizacion.cuerpo.autorizacionId,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

/**
 * Dos líneas del mismo artículo: la del lote vencido sale al vender a Q2.00 la unidad y la otra, sin existencia, se
 * descarga después con una entrada a Q30.00.
 */
async function ventaDescargadaEnDosTiempos() {
  const { articuloId, productoId, lote } = await articuloConLotes(e);
  const otroProducto = await crearProducto(e, { articuloId });
  const [vencido, vigente] = [await lote(AYER, 2), await lote(null, 0)];
  const venta = await venderConVencido([
    { productoId, loteId: vencido, cantidad: '2' },
    { productoId: otroProducto, loteId: vigente, cantidad: '2' },
  ]);
  expect(estados(venta)).toEqual(['hecha', 'pendiente']);
  const compra = await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: HOY,
    renglones: [{ articuloId, loteId: vigente, cantidad: '2', costoTotal: '60.00' }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
  const { lineaId } = await lineaPendiente(e, venta.id);
  expect(await descargar(e, [{ lineaId, lotes: [{ loteId: vigente, cantidad: '2' }] }])).toMatchObject([
    { descargada: true },
  ]);
  return { venta, nombres: [await nombreDe(productoId), await nombreDe(otroProducto)] as const };
}

const deProducto = async (nombre: string, dia = HOY) =>
  (await filasDe('ventas-por-producto', 'productos', dia)).find((fila) => fila['producto'] === nombre)!;

describe('costo de una línea descargada después', () => {
  it('cada línea lleva el costo completo de su salida, sale bajo el costo y lo conserva al anularse', async () => {
    const { venta, nombres } = await ventaDescargadaEnDosTiempos();
    const [alVender, despues] = [await costoDeSuSalida(venta.id, 1), await costoDeSuSalida(venta.id, 2)];
    const margenDe = (costo: string) => expect.objectContaining({ costo, margen: expect.any(String) });

    expect(Number(despues)).toBeGreaterThan(20);
    expect(despues).not.toBe(alVender);
    expect(await deProducto(nombres[0])).toEqual(margenDe(alVender));
    expect(await deProducto(nombres[1])).toEqual(margenDe(despues));
    expect(await filasDe('descuentos-y-anulaciones', 'bajo-el-costo')).toContainEqual(
      expect.objectContaining({ producto: nombres[1], costo: despues }),
    );

    expect((await anular(e, venta, { mercaderia: { volvio: true } })).estado).toBe(200);
    const antier = sumarDias(HOY, -40);
    await comoPropietario('update cuentas_por_cobrar.ventas set fecha = $2, fecha_de_entrega = $2 where id = $1', [
      venta.id,
      antier,
    ]);
    // Con PEPS, anular la primera salida recalcula la segunda: se conserva el costo con que quedó cada una.
    const [primera, segunda] = [await costoDeSuSalida(venta.id, 1), await costoDeSuSalida(venta.id, 2)];
    expect(await deProducto(nombres[0], antier)).toEqual(margenDe(primera));
    expect(await deProducto(nombres[1], antier)).toEqual(margenDe(segunda));
    expect(await deProducto(nombres[1])).toMatchObject({ costo: `-${segunda}` });
  });

  it('en un combo, el servicio que lleva dentro no deja sin costo a lo que sí salió', async () => {
    const pan = await articuloALaVenta(e, 10);
    const servicio = await crearProducto(e, { tipo: 'servicio' });
    const combo = await crearProducto(e, {
      tipo: 'combo',
      componentes: [
        { productoId: pan.productoId, cantidad: '1' },
        { productoId: servicio, cantidad: '1' },
      ],
    });

    expect((await vender(e, [combo])).estado).toBe(201);

    expect(await deProducto(await nombreDe(combo))).toMatchObject({ costo: '4.00', margen: expect.any(String) });
  });
});

async function tomarPedido(productoId: string) {
  const { clienteId } = await registrarCliente(e.cuenta, `Cliente ${randomUUID().slice(0, 8)}`);
  const pedido = await vender(e, [productoId], {
    ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega', condicion: 'contado' },
    pagos: [],
  });
  expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
  return pedido.cuerpo;
}

describe('lo que no ha salido', () => {
  it('un pedido sin entregar no es un bien sin descarga', async () => {
    const { productoId } = await articuloALaVenta(e, 5);
    await tomarPedido(productoId);
    const nombre = await nombreDe(productoId);
    expect((await filasDe('ventas-sin-descarga', 'lineas')).map((fila) => fila['producto'])).not.toContain(nombre);
  });

  it('va aparte en «Ventas de bienes sin descarga» y no suma con lo vigente', async () => {
    const antes = await filasDe('ventas-sin-descarga', 'lineas');
    const { productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;
    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const cuerpo = await reporte('ventas-sin-descarga');

    expect(cuerpo.secciones[0]!.filas).toEqual(antes);
    expect(cuerpo.secciones[1]).toMatchObject({
      clave: 'anuladas-sin-descarga',
      filas: [{ numero: venta.numeroImpreso, fechaDeAnulacion: HOY, total: '20.00' }],
    });
    expect(cuerpo.totales).toContainEqual(expect.objectContaining({ clave: 'totalAnulado', valor: '20.00' }));
  });
});

async function venderUnVencido() {
  const { productoId, lote } = await articuloConLotes(e);
  const venta = await venderConVencido([{ productoId, loteId: await lote(AYER, 2), cantidad: '2' }]);
  return venta.numeroImpreso as string;
}

/** Vende lo que no hay y lo saca desde «Por descargar» de un lote vencido. */
async function venderYDescargarUnVencido() {
  const { productoId, lote } = await articuloConLotes(e);
  const [vacio, vencido] = [await lote(null, 0), await lote(AYER, 2)];
  const venta = await vender(e, [], {
    lineas: [{ productoId, loteId: vacio, cantidad: '2' }],
    pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
  });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const { lineaId } = await lineaPendiente(e, venta.cuerpo.id);
  const lotes = [{ loteId: vencido, cantidad: '2' }];
  const salida = { tipo: 'descarga', lineaId, lotes, ...MOTIVO };
  const autorizacion = await autorizarVencido(e, salida, { quien: e.cuenta.propietario });
  expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
  const pedido = { lineaId, lotes, ...MOTIVO, autorizacionDeLoteVencidoId: autorizacion.cuerpo.autorizacionId };
  expect(await descargar(e, [pedido])).toMatchObject([{ descargada: true }]);
  return venta.cuerpo.numeroImpreso as string;
}

/** Toma un pedido y lo entrega con un lote vencido. */
async function entregarUnVencido() {
  const { productoId, lote } = await articuloConLotes(e);
  const vencido = await lote(AYER, 2);
  const pedido = await tomarPedido(productoId);
  const lotes = [{ lineaId: pedido.lineas[0].id, loteId: vencido }];
  const salida = { tipo: 'entrega', ventaId: pedido.id, lotes, ...MOTIVO };
  const autorizacion = await autorizarVencido(e, salida);
  expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
  const entregado = await e.vendedor.post(`${VENTAS}/${pedido.id}/entregar`, {
    ...{ lotes, ...MOTIVO, autorizacionDeLoteVencidoId: autorizacion.cuerpo.autorizacionId },
    pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
  });
  expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
  return entregado.cuerpo.numeroImpreso as string;
}

describe('lotes vencidos autorizados', () => {
  it('salen los de la venta, los de la entrega y los de «Por descargar», con alcance por caja y control', async () => {
    const numeros = [await venderUnVencido(), await entregarUnVencido(), await venderYDescargarUnVencido()];

    const filas = await filasDe('descuentos-y-anulaciones', 'lotes-vencidos');

    expect(filas).toHaveLength(3);
    expect(filas.map((fila) => fila['numero'])).toEqual(expect.arrayContaining(numeros));
    for (const fila of filas) {
      expect(fila).toMatchObject({ fecha: HOY, caja: 'Caja uno', motivo: 'Reciclaje' });
      expect(String(fila['cantidad'])).toMatch(/^2 \S+/);
      expect(fila['lote']).toMatch(/^L-/);
      expect(fila['vendedor']).toBeTruthy();
      expect(fila['autorizadoPor']).toBeTruthy();
      expect(fila['autorizadoPor']).not.toBe(fila['vendedor']);
    }
    const excel = await e.cuenta.propietario.get(
      `${REPORTES}/descuentos-y-anulaciones/exportar?desde=${HOY}&hasta=${HOY}`,
    );
    expect(excel.estado, JSON.stringify(excel.cuerpo)).toBe(200);

    const delEncargado = async () => {
      const respuesta = await reporte('descuentos-y-anulaciones', HOY, e.encargado);
      return respuesta.secciones.find(({ clave }) => clave === 'lotes-vencidos')!.filas;
    };
    await darPermiso(e, e.encargadoId, `${P}.reportes-de-ventas.ver`);
    await comoPropietario('delete from cuentas_por_cobrar.accesos_a_cajas where usuario_id = $1', [e.encargadoId]);
    await darPermiso(e, e.encargadoId, `${P}.cajas.ver-todas`);
    expect(await delEncargado()).toEqual([]);
    await darPermiso(e, e.encargadoId, `${P}.reportes-de-ventas.ver-control`);
    expect(await delEncargado()).toHaveLength(3);
    await comoPropietario('delete from core.usuario_permisos where usuario_id = $1 and permiso = $2', [
      e.encargadoId,
      `${P}.cajas.ver-todas`,
    ]);
    expect(await delEncargado()).toEqual([]);
  });
});
