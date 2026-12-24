/**
 * DEMO-6m (3C1): la rotación cuenta las ventas como salidas, netas de anulaciones y devoluciones, sin traslados ni
 * ajustes, y cuadra con «Ventas por producto» y con el kardex.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearBodega, kardexDe, salida } from './soporte/escenario-de-kardex.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { trasladar } from './soporte/escenario-de-traslados.js';
import {
  anular,
  articuloALaVenta,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const PERIODO = `desde=${HOY}&hasta=${HOY}`;

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let articuloId: string;
let ventaId: string;

const deCantidad = (cantidad: number) => ({
  pagos: [{ medioId: e.medios.efectivo, monto: `${cantidad * 10}.00` }],
});

const venderUnidades = async (productoId: string, cantidad: number) => {
  const venta = await vender(e, [productoId], {
    ...deCantidad(cantidad),
    lineas: [{ productoId, cantidad: String(cantidad) }],
  });
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  return venta.cuerpo as { id: string; total: string };
};

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Rotacionconventas');
  const articulo = await articuloALaVenta(e, 100);
  articuloId = articulo.articuloId;
  ventaId = (await venderUnidades(articulo.productoId, 10)).id;
  const anulada = await venderUnidades(articulo.productoId, 4);
  expect((await anular(e, anulada, { mercaderia: { volvio: true }, quien: e.cuenta.propietario })).estado).toBe(200);
  await salida(e.cuenta.propietario, e, {
    bodegaId: e.bodegaId,
    fecha: HOY,
    renglones: [{ articuloId, cantidad: '5' }],
  });
  const destino = await crearBodega(e.cuenta.propietario);
  const traslado = await trasladar(e.cuenta.propietario, {
    origen: e.bodegaId,
    destino,
    fecha: HOY,
    renglones: [{ articuloId, cantidad: '7' }],
  });
  expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
});

const rotacion = async () => {
  const respuesta = await e.cuenta.propietario.get(`/api/inventarios/reportes/rotacion?${PERIODO}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.filas[0].celdas;
};

describe('rotación con ventas', () => {
  it('cuenta la venta vigente y el consumo, sin la anulada ni el traslado', async () => {
    // 10 vendidas + 5 consumidas, a Q2.00; de 0 a 85 unidades, media 42.5.
    expect(await rotacion()).toMatchObject({
      salidas: '15.0000',
      costoDeLasSalidas: '30.00',
      existenciaMedia: '42.5000',
      rotacion: '0.35',
      diasDeInventario: 3,
    });
  });

  it('cuadra con «Ventas por producto» y con el kardex', async () => {
    const productos = await e.cuenta.propietario.get(`/api/${P}/reportes/ventas-por-producto?${PERIODO}`);
    const { renglones } = await kardexDe(e.cuenta.propietario, articuloId);
    const [vendido] = productos.cuerpo.secciones[0].filas;

    expect(Number(vendido.cantidad)).toBe(10);
    expect(vendido.costo).toBe('20.00');
    const salidasPorVenta = renglones.filter((r: any) => r.clase === 'salida_por_venta');
    expect(salidasPorVenta.map((r: any) => r.salida)).toEqual(['10.0000']);
  });

  it('lo que el cliente devuelve se resta', async () => {
    const [movimiento] = await comoPropietario<{ id: string }>(
      `select m.id from inventarios.movimientos m join inventarios.documentos d on d.id = m.documento_id
       where d.documento_de_origen_id in (select id from cuentas_por_cobrar.lineas_de_venta where venta_id = $1)
          or d.documento_de_origen_id = $1`,
      [ventaId],
    );
    await mediador.enviar(await operadorDeLaCuenta(e.cuenta), 'inventarios.registrar_devolucion_de_venta', {
      origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
      fecha: HOY,
      renglones: [{ movimientoDeSalidaId: movimiento!.id, cantidad: '3' }],
    });

    expect(await rotacion()).toMatchObject({ salidas: '12.0000', costoDeLasSalidas: '24.00', rotacion: '0.27' });
  });
});
