import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  anular,
  articuloALaVenta,
  crearProducto,
  darAccesoALaBodega,
  estados,
  existenciaDe,
  ingresar,
  prepararDescarga,
  quitarAccesoALaBodega,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
const AYER = sumarDias(HOY, -1);
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Lotes');
});

/** Un artículo con lotes: `lote` crea uno con su vencimiento y le mete existencia. */
async function articuloConLotes() {
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
    manejaLotes: true,
    manejaVencimiento: false,
  });
  const lote = async (codigo: string, fechaDeVencimiento: string | null, cantidad = 10) => {
    const respuesta = await e.cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, {
      codigo,
      fechaDeVencimiento,
    });
    expect(respuesta.estado).toBe(201);
    await ingresar(e, { articuloId, cantidad, loteId: respuesta.cuerpo.id, fecha: sumarDias(HOY, -2) });
    return respuesta.cuerpo.id as string;
  };
  return { articuloId, productoId: await crearProducto(e, { articuloId }), lote };
}

const venderDelLote = (productoId: string, loteId: string | undefined, cambios: Record<string, unknown> = {}) =>
  e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      lineas: [{ productoId, loteId, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
      ...cambios,
    }),
  );

const enElLote = async (loteId: string) =>
  Number(
    (
      await comoPropietario<{ total: string }>(
        `select coalesce(sum(cantidad), 0)::text as total from inventarios.existencias where lote_id = $1`,
        [loteId],
      )
    )[0]!.total,
  );

describe('venta de un combo y de un platillo por existencia', () => {
  it('descarga cada componente por su cantidad, junto con el mismo artículo suelto', async () => {
    const pan = await articuloALaVenta(e, 50);
    const tamal = await crearArticulo(e.cuenta.propietario, e.referencias, { tipoDeInventario: 'producto_terminado' });
    await ingresar(e, { articuloId: tamal, cantidad: 50 });
    const platillo = await crearProducto(e, { tipo: 'platillo', articuloId: tamal, descarga: 'existencia' });
    const combo = await crearProducto(e, {
      tipo: 'combo',
      precio: '25.00',
      componentes: [
        { productoId: pan.productoId, cantidad: '3' },
        { productoId: platillo, cantidad: '1' },
      ],
    });

    const respuesta = await vender(e, [combo, pan.productoId], {
      pagos: [{ medioId: e.medios.efectivo, monto: '70.00' }],
    });

    expect(respuesta.estado).toBe(201);
    expect(estados(respuesta.cuerpo)).toEqual(['no_aplica', 'hecha', 'hecha', 'hecha']);
    expect(await existenciaDe(pan.articuloId)).toBe(50 - 6 - 2);
    expect(await existenciaDe(tamal)).toBe(48);
    expect(await salidasDe(respuesta.cuerpo.id)).toHaveLength(1);
  });
});

describe('venta de un artículo con lotes', () => {
  it('sale del lote elegido; sin lote o dentro de un combo se rechaza', async () => {
    const { productoId, lote } = await articuloConLotes();
    const primero = await lote('L-1', sumarDias(HOY, 100));
    const elegido = await lote('L-2', sumarDias(HOY, 200));
    const combo = await crearProducto(e, { tipo: 'combo', componentes: [{ productoId, cantidad: '1' }] });

    const vendida = await venderDelLote(productoId, elegido);
    const sinLote = await venderDelLote(productoId, undefined);
    const enCombo = await vender(e, [combo]);

    expect(vendida.estado).toBe(201);
    expect(await enElLote(primero)).toBe(10);
    expect(await enElLote(elegido)).toBe(8);
    expect(sinLote.cuerpo.error.codigo).toBe('lote_obligatorio');
    expect(enCombo.cuerpo.error.codigo).toBe('lote_obligatorio');
  });

  it('el mostrador da los lotes por vencimiento, los sin fecha al final, con la fecha de hoy y el aviso', async () => {
    const { articuloId, lote } = await articuloConLotes();
    await lote('SIN-FECHA', null);
    await lote('LEJANO', sumarDias(HOY, 90));
    await lote('VENCIDO', AYER);

    const respuesta = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    expect(respuesta.cuerpo).toMatchObject({ hoy: HOY, diasDeAviso: 30 });
    const articulo = respuesta.cuerpo.articulos.find((a: { articuloId: string }) => a.articuloId === articuloId);
    expect(articulo.manejaLotes).toBe(true);
    expect(articulo.lotes.map((l: { codigo: string }) => l.codigo)).toEqual(['VENCIDO', 'LEJANO', 'SIN-FECHA']);
    expect(articulo.lotes[1]).toMatchObject({ fechaDeVencimiento: sumarDias(HOY, 90), disponible: '10.0000' });
  });

  it('los lotes sin vencimiento van del más antiguo al más nuevo, no por su código', async () => {
    const { articuloId, lote } = await articuloConLotes();
    await lote('Z-PRIMERO', null);
    await lote('A-SEGUNDO', null);
    const anterior = await e.cuenta.propietario.post(`/api/inventarios/articulos/${articuloId}/lotes`, {
      codigo: 'M-DE-ANTES',
      fechaDeVencimiento: null,
      fechaDeFabricacion: sumarDias(HOY, -400),
    });
    await ingresar(e, { articuloId, cantidad: 1, loteId: anterior.cuerpo.id, fecha: sumarDias(HOY, -2) });

    const respuesta = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    const articulo = respuesta.cuerpo.articulos.find((a: { articuloId: string }) => a.articuloId === articuloId);
    expect(articulo.lotes.map((l: { codigo: string }) => l.codigo)).toEqual(['M-DE-ANTES', 'Z-PRIMERO', 'A-SEGUNDO']);
  });
});

describe('lotes vencidos', () => {
  it('el que vence hoy se vende y el que venció ayer no, aunque se permita dejar por descargar', async () => {
    const { productoId, lote } = await articuloConLotes();
    const deHoy = await lote('HOY', HOY);
    const deAyer = await lote('AYER', AYER, 1);
    const claveDeIdempotencia = randomUUID();

    const hoy = await venderDelLote(productoId, deHoy);
    const ayer = await venderDelLote(productoId, deAyer, { claveDeIdempotencia });

    expect(hoy.estado).toBe(201);
    expect(ayer.cuerpo.error.codigo).toBe('lote_vencido');
    expect(await enElLote(deAyer)).toBe(1);
    const guardadas = await comoPropietario(
      `select id from cuentas_por_cobrar.ventas where clave_de_idempotencia = $1`,
      [claveDeIdempotencia],
    );
    expect(guardadas).toEqual([]);
  });

  it('una venta con fecha anterior al vencimiento sí lo lleva', async () => {
    const { productoId, lote } = await articuloConLotes();
    const deAyer = await lote('AYER', AYER);

    const respuesta = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId, loteId: deAyer, cantidad: '2' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
        fecha: AYER,
        motivoDeRetrofecha: 'Se anotó en papel',
      }),
    );

    expect(respuesta.estado).toBe(201);
    expect(await enElLote(deAyer)).toBe(8);
  });
});

describe('anular, los otros caminos', () => {
  it('un error de registro devuelve la existencia al kardex', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 10);
    const venta = (await vender(e, [productoId])).cuerpo;

    const anulada = await anular(e, venta, { mercaderia: { volvio: false, causa: 'error_de_registro' } });

    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', avisos: [] });
    expect(estados(anulada.cuerpo)).toEqual(['revertida']);
    expect(await existenciaDe(articuloId)).toBe(10);
    expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('lo que estaba por descargar pasa a «no aplica», con su aviso', async () => {
    const { productoId } = await articuloALaVenta(e, 0);
    const venta = (await vender(e, [productoId])).cuerpo;

    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });

    expect(estados(anulada.cuerpo)).toEqual(['no_aplica']);
    expect(anulada.cuerpo.avisos).toEqual([expect.stringContaining('ya no se descargará')]);
  });

  it('para devolver hay que ver la bodega', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 10);
    const venta = (await vender(e, [productoId])).cuerpo;
    await quitarAccesoALaBodega(e);

    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });
    await darAccesoALaBodega(e);

    expect(anulada.cuerpo.error.codigo).toBe('usuario_sin_bodega_de_la_caja');
    expect(await existenciaDe(articuloId)).toBe(8);
  });

  it('con Inventarios desactivado falla cerrado', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 10);
    const venta = (await vender(e, [productoId])).cuerpo;
    const modulo = `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/inventarios`;
    expect((await entorno.soporte.delete(modulo)).estado).toBeLessThan(300);

    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });
    expect((await entorno.soporte.put(modulo, {})).estado).toBeLessThan(300);

    expect(anulada.cuerpo.error.codigo).toBe('requiere_inventarios');
    expect(await existenciaDe(articuloId)).toBe(8);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});

describe('reintento a la vez de la última unidad', () => {
  it('con «bloquear», las dos peticiones responden la misma venta', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 2);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const cambio = await entorno.soporte.put(`/api/configuracion/${P}.inventario.sin_existencia`, {
      nivel: 'empresa',
      valor: 'bloquear',
    });
    expect(cambio.estado).toBe(204);
    const pedido = ventaDe(e, {
      lineas: [{ productoId, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
    });

    const respuestas = await Promise.all([e.vendedor.post(VENTAS, pedido), e.vendedor.post(VENTAS, pedido)]);

    expect(respuestas.map((r) => r.estado)).toEqual([201, 201]);
    expect(respuestas[0]!.cuerpo.id).toBe(respuestas[1]!.cuerpo.id);
    expect(await salidasDe(respuestas[0]!.cuerpo.id)).toHaveLength(1);
    expect(await existenciaDe(articuloId)).toBe(0);
  });
});
