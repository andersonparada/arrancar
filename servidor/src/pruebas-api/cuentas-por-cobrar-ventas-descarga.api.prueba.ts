import { beforeAll, describe, expect, it } from 'vitest';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  anular,
  articuloALaVenta,
  darAccesoALaBodega,
  estados,
  existenciaDe,
  ponerBodegaEnLaCaja,
  prepararDescarga,
  PRODUCTOS,
  quitarAccesoALaBodega,
  salidasDe,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { entrada, kardexDe } from './soporte/escenario-de-kardex.js';
import { sinModulo } from './soporte/sin-modulo.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Descarga');
});

describe('venta con descarga', () => {
  it('descarga de la bodega de la caja, ligada a la venta, y guarda el costo sin mostrarlo', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 10);

    const respuesta = await vender(e, [productoId]);

    expect(respuesta.estado).toBe(201);
    expect(estados(respuesta.cuerpo)).toEqual(['hecha']);
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain('costo');
    expect(await existenciaDe(articuloId)).toBe(8);
    expect(await salidasDe(respuesta.cuerpo.id)).toHaveLength(1);
    const [fila] = await comoPropietario<{ costo_al_registrar: string; documento_de_inventario_id: string }>(
      `select costo_al_registrar, documento_de_inventario_id from cuentas_por_cobrar.ventas where id = $1`,
      [respuesta.cuerpo.id],
    );
    expect(fila!.costo_al_registrar).toBe('4.00');
    expect(fila!.documento_de_inventario_id).not.toBeNull();
    expect((await kardexDe(e.cuenta.propietario, articuloId)).renglones).toHaveLength(2);
  });

  it('lo que no alcanza queda por descargar y lo demás sale', async () => {
    const con = await articuloALaVenta(e, 10);
    const sin = await articuloALaVenta(e, 0);

    const respuesta = await vender(e, [con.productoId, sin.productoId]);

    expect(respuesta.estado).toBe(201);
    expect(estados(respuesta.cuerpo)).toEqual(['hecha', 'pendiente']);
    expect(await existenciaDe(con.articuloId)).toBe(8);
    expect(await existenciaDe(sin.articuloId)).toBe(0);
  });

  it('dice lo que hay en la bodega de la caja, sin costos', async () => {
    const { articuloId } = await articuloALaVenta(e, 5);

    const respuesta = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    expect(respuesta.cuerpo).toMatchObject({ controlaExistencias: true, problema: null, bodega: { id: e.bodegaId } });
    expect(respuesta.cuerpo.articulos).toContainEqual(
      expect.objectContaining({ articuloId, disponible: '5.0000', manejaLotes: false, lotes: [] }),
    );
  });

  it('quien no tiene la bodega de la caja no vende lo que lleva existencia', async () => {
    const { productoId } = await articuloALaVenta(e, 5);
    await quitarAccesoALaBodega(e);

    const respuesta = await vender(e, [productoId]);
    const existencias = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    await darAccesoALaBodega(e);
    expect(respuesta.cuerpo.error.codigo).toBe('usuario_sin_bodega_de_la_caja');
    expect(existencias.cuerpo).toMatchObject({ problema: 'usuario_sin_bodega_de_la_caja', articulos: [] });
  });

  it('a la caja directa solo se le cambia la bodega', async () => {
    const renombrada = await ponerBodegaEnLaCaja(e, e.cajaDirectaId, 'Otra');
    const conBodega = await ponerBodegaEnLaCaja(e, e.cajaDirectaId, 'Venta directa');

    expect(renombrada.cuerpo.error.codigo).toBe('caja_directa_intocable');
    expect(conBodega.estado).toBe(200);
  });
});

describe('anular una venta con mercadería', () => {
  it('pregunta si volvió; si volvió, la existencia regresa', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 10);
    const venta = (await vender(e, [productoId])).cuerpo;

    const sinDecir = await anular(e, venta);
    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });

    expect(sinDecir.cuerpo.error.codigo).toBe('falta_saber_si_volvio');
    expect(anulada.estado).toBe(200);
    expect(estados(anulada.cuerpo)).toEqual(['revertida']);
    expect(await existenciaDe(articuloId)).toBe(10);
    expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('el kardex cuadra', async () => {
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});

describe('según la configuración', () => {
  it('con «bloquear», la venta sin existencia no se guarda ni deja salida', async () => {
    const con = await articuloALaVenta(e, 10);
    const sin = await articuloALaVenta(e, 0);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const cambio = await entorno.soporte.put(`/api/configuracion/${P}.inventario.sin_existencia`, {
      nivel: 'empresa',
      valor: 'bloquear',
    });
    expect(cambio.estado).toBe(204);

    const respuesta = await vender(e, [con.productoId, sin.productoId]);

    expect(respuesta.cuerpo.error.codigo).toBe('sin_existencia');
    expect(await existenciaDe(con.articuloId)).toBe(10);
  });

  it('con el control apagado no se ofrece lo que descarga; se pasa a «sin control» y se vincula de vuelta', async () => {
    const { articuloId, productoId } = await articuloALaVenta(e, 3);
    const conControl = await e.cuenta.propietario.post(`${PRODUCTOS}/vender-sin-control`, {
      productoIds: [productoId],
    });
    await ponerElControl(false);

    const rechazada = await vender(e, [productoId]);
    const cambiados = await e.cuenta.propietario.post(`${PRODUCTOS}/vender-sin-control`, {
      productoIds: [productoId],
    });
    const vendida = await vender(e, [productoId]);
    await ponerElControl(true);
    const porVincular = await vender(e, [productoId]);
    const vinculado = await e.cuenta.propietario.post(`${PRODUCTOS}/${productoId}/vincular-articulo`, { articuloId });

    expect(conControl.cuerpo.error.codigo).toBe('control_de_existencias_encendido');
    expect(rechazada.cuerpo.error.codigo).toBe('requiere_inventarios');
    expect(cambiados.cuerpo).toMatchObject([{ tipo: 'bien_sin_existencia' }]);
    expect(vendida.estado).toBe(201);
    expect(porVincular.cuerpo.error.codigo).toBe('producto_por_vincular');
    expect(vinculado.cuerpo).toMatchObject({ tipo: 'articulo', articuloId });
    expect(await existenciaDe(articuloId)).toBe(3);
  });
});

const ponerElControl = (valor: boolean) =>
  comoPropietario(
    `update cuentas_por_cobrar.funciones_de_empresa set control_de_existencias = $2 where empresa_id = $1`,
    [e.cuenta.empresaId, valor],
  );

describe('con Inventarios desactivado', () => {
  it('sin Inventarios, el producto que ya tiene ventas se pasa a «sin control» y se sigue vendiendo', async () => {
    // Empresa propia: con ventas por descargar, Inventarios no se puede desactivar.
    const propia = await prepararDescarga(entorno, 'SinInventarios');
    const { articuloId, productoId } = await articuloALaVenta(propia, 5);
    expect((await vender(propia, [productoId])).estado).toBe(201);

    await sinModulo({ entorno, cuentaId: propia.cuenta.cuentaId, modulo: 'inventarios' }, async () => {
      expect((await vender(propia, [productoId])).cuerpo.error.codigo).toBe('requiere_inventarios');
      const cambiados = await propia.cuenta.propietario.post(`${PRODUCTOS}/vender-sin-control`, {
        productoIds: [productoId],
      });
      expect(cambiados.estado).toBe(200);
      expect(cambiados.cuerpo).toMatchObject([{ tipo: 'bien_sin_existencia' }]);
      expect((await vender(propia, [productoId])).estado).toBe(201);
    });

    expect(await existenciaDe(articuloId)).toBe(3);
  });
});

describe('con el mes de la venta ya cerrado', () => {
  it('lo que volvió entra como devolución con fecha de hoy', async () => {
    const mesAnterior = primerDiaDelMes(-1);
    const { articuloId, productoId } = await articuloALaVenta(e, 0);
    const compra = await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: mesAnterior,
      renglones: [{ articuloId, cantidad: '10', costoTotal: '20.00' }],
    });
    expect(compra.estado).toBe(201);
    const venta = await e.cuenta.propietario.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId, cantidad: '2' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
        fecha: mesAnterior,
        motivoDeRetrofecha: 'Se anotó en papel',
      }),
    );
    expect(estados(venta.cuerpo)).toEqual(['hecha']);
    expect((await cerrarMes(e.cuenta.propietario, mesAnterior)).estado).toBeLessThan(300);

    const anulada = await anular(e, venta.cuerpo, { mercaderia: { volvio: true }, quien: e.cuenta.propietario });

    expect(anulada.estado).toBe(200);
    expect(await existenciaDe(articuloId)).toBe(10);
    const devoluciones = await comoPropietario<{ fecha: string }>(
      `select fecha::text from inventarios.documentos where documento_de_origen_id = $1 and clase = 'devolucion_de_venta'`,
      [venta.cuerpo.id],
    );
    expect(devoluciones).toEqual([{ fecha: HOY }]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});
