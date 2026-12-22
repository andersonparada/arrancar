import { beforeAll, describe, expect, it } from 'vitest';
import {
  autorizarVenta,
  CAJAS,
  P,
  prepararVentas,
  VENTAS,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { crearArticulo, crearBodega, entrada, kardexDe } from './soporte/escenario-de-kardex.js';
import { crearReferencias, type ReferenciasDeArticulo } from './inventarios.soporte.js';

const entorno = usarEntornoApi();
const PRODUCTOS = `/api/${P}/productos`;
let e: EscenarioDeVentas;
let referencias: ReferenciasDeArticulo;
let bodegaId: string;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Descarga', ['terceros', 'libro-de-compras', 'inventarios', 'cuentas-por-cobrar']);
  referencias = await crearReferencias(e.cuenta.propietario);
  bodegaId = await crearBodega(e.cuenta.propietario);
  await ponerBodegaEnLaCaja(e.cajaId, 'Caja uno');
  await comoPropietario(
    `insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id) values ($1, $2, $3)`,
    [bodegaId, e.vendedorId, e.cuenta.empresaId],
  );
});

async function ponerBodegaEnLaCaja(cajaId: string, nombre: string, bodega: string | null = bodegaId) {
  return e.cuenta.propietario.put(`${CAJAS}/${cajaId}`, { nombre, localidadId: null, bodegaId: bodega, activa: true });
}

let consecutivo = 0;

/** Un artículo con su producto de Q10.00 y, si se pide, existencia a Q2.00 la unidad. */
async function articuloALaVenta(existencia: number) {
  consecutivo += 1;
  const articuloId = await crearArticulo(e.cuenta.propietario, referencias);
  if (existencia > 0) {
    const respuesta = await entrada(e.cuenta.propietario, {
      bodegaId,
      fecha: HOY,
      renglones: [{ articuloId, cantidad: String(existencia), costoTotal: `${existencia * 2}.00` }],
    });
    expect(respuesta.estado).toBe(201);
  }
  const producto = await e.cuenta.propietario.post(PRODUCTOS, {
    nombre: `Refresco ${consecutivo}`,
    codigo: null,
    tipo: 'articulo',
    articuloId,
    descarga: null,
    precio: '10.00',
    categoriaDeVenta: null,
    conceptoDeIngresoId: null,
    claseFiscal: 'gravada',
    activo: true,
    componentes: [],
  });
  expect(producto.estado).toBe(201);
  return { articuloId, productoId: producto.cuerpo.id as string };
}

const vender = (productos: string[], cambios: Record<string, unknown> = {}) =>
  e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      lineas: productos.map((productoId) => ({ productoId, cantidad: '2' })),
      pagos: [{ medioId: e.medios.efectivo, monto: `${productos.length * 20}.00` }],
      ...cambios,
    }),
  );

const existenciaDe = async (articuloId: string) =>
  Number(
    (
      await comoPropietario<{ total: string }>(
        `select coalesce(sum(cantidad), 0)::text as total from inventarios.existencias where articulo_id = $1`,
        [articuloId],
      )
    )[0]!.total,
  );

const salidasDe = (ventaId: string) =>
  comoPropietario<{ id: string; estado: string }>(
    `select id, estado from inventarios.documentos where documento_de_origen_id = $1 and clase = 'salida_por_venta'`,
    [ventaId],
  );

const estados = (venta: { lineas: { estadoDeDescarga: string }[] }) => venta.lineas.map((l) => l.estadoDeDescarga);

async function anular(venta: { id: string; total: string }, mercaderia?: Record<string, unknown>, quien = e.vendedor) {
  const autorizacionId = await autorizarVenta(e, {
    accion: 'anular_venta',
    referencia: venta.id,
    montoEnCentavos: Math.round(Number(venta.total) * 100),
    solicita: quien,
  });
  return quien.post(`${VENTAS}/${venta.id}/anular`, { motivo: 'Se cobró mal', autorizacionId, mercaderia });
}

describe('venta con descarga', () => {
  it('descarga de la bodega de la caja, ligada a la venta, y guarda el costo sin mostrarlo', async () => {
    const { articuloId, productoId } = await articuloALaVenta(10);

    const respuesta = await vender([productoId]);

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
    const con = await articuloALaVenta(10);
    const sin = await articuloALaVenta(0);

    const respuesta = await vender([con.productoId, sin.productoId]);

    expect(respuesta.estado).toBe(201);
    expect(estados(respuesta.cuerpo)).toEqual(['hecha', 'pendiente']);
    expect(await existenciaDe(con.articuloId)).toBe(8);
    expect(await existenciaDe(sin.articuloId)).toBe(0);
  });

  it('dice lo que hay en la bodega de la caja, sin costos', async () => {
    const { articuloId } = await articuloALaVenta(5);

    const respuesta = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    expect(respuesta.cuerpo).toMatchObject({ controlaExistencias: true, problema: null, bodega: { id: bodegaId } });
    expect(respuesta.cuerpo.articulos).toContainEqual(
      expect.objectContaining({ articuloId, disponible: '5.0000', manejaLotes: false, lotes: [] }),
    );
  });

  it('quien no tiene la bodega de la caja no vende lo que lleva existencia', async () => {
    const { productoId } = await articuloALaVenta(5);
    await comoPropietario(`delete from inventarios.accesos_a_bodegas where usuario_id = $1`, [e.vendedorId]);

    const respuesta = await vender([productoId]);
    const existencias = await e.vendedor.get(`/api/${P}/mostrador/${e.cajaId}/existencias`);

    await comoPropietario(
      `insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id) values ($1, $2, $3)`,
      [bodegaId, e.vendedorId, e.cuenta.empresaId],
    );
    expect(respuesta.cuerpo.error.codigo).toBe('usuario_sin_bodega_de_la_caja');
    expect(existencias.cuerpo).toMatchObject({ problema: 'usuario_sin_bodega_de_la_caja', articulos: [] });
  });

  it('a la caja directa solo se le cambia la bodega', async () => {
    const renombrada = await ponerBodegaEnLaCaja(e.cajaDirectaId, 'Otra');
    const conBodega = await ponerBodegaEnLaCaja(e.cajaDirectaId, 'Venta directa');

    expect(renombrada.cuerpo.error.codigo).toBe('caja_directa_intocable');
    expect(conBodega.estado).toBe(200);
  });
});

describe('anular una venta con mercadería', () => {
  it('pregunta si volvió; si volvió, la existencia regresa', async () => {
    const { articuloId, productoId } = await articuloALaVenta(10);
    const venta = (await vender([productoId])).cuerpo;

    const sinDecir = await anular(venta);
    const anulada = await anular(venta, { volvio: true });

    expect(sinDecir.cuerpo.error.codigo).toBe('falta_saber_si_volvio');
    expect(anulada.estado).toBe(200);
    expect(estados(anulada.cuerpo)).toEqual(['revertida']);
    expect(await existenciaDe(articuloId)).toBe(10);
    expect(await salidasDe(venta.id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('una merma no regresa la existencia', async () => {
    const { articuloId, productoId } = await articuloALaVenta(10);
    const venta = (await vender([productoId])).cuerpo;

    const anulada = await anular(venta, { volvio: false, causa: 'merma' });

    expect(anulada.estado).toBe(200);
    expect(anulada.cuerpo.avisos).toHaveLength(1);
    expect(await existenciaDe(articuloId)).toBe(8);
  });

  it('el kardex cuadra', async () => {
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});

describe('según la configuración', () => {
  it('con «bloquear», la venta sin existencia no se guarda ni deja salida', async () => {
    const con = await articuloALaVenta(10);
    const sin = await articuloALaVenta(0);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const cambio = await entorno.soporte.put(`/api/configuracion/${P}.inventario.sin_existencia`, {
      nivel: 'empresa',
      valor: 'bloquear',
    });
    expect(cambio.estado).toBe(204);

    const respuesta = await vender([con.productoId, sin.productoId]);

    expect(respuesta.cuerpo.error.codigo).toBe('sin_existencia');
    expect(await existenciaDe(con.articuloId)).toBe(10);
  });

  it('con el control apagado no se ofrece lo que descarga; se pasa a «sin control» y se vincula de vuelta', async () => {
    const { articuloId, productoId } = await articuloALaVenta(3);
    const conControl = await e.cuenta.propietario.post(`${PRODUCTOS}/vender-sin-control`, {
      productoIds: [productoId],
    });
    await ponerElControl(false);

    const rechazada = await vender([productoId]);
    const cambiados = await e.cuenta.propietario.post(`${PRODUCTOS}/vender-sin-control`, {
      productoIds: [productoId],
    });
    const vendida = await vender([productoId]);
    await ponerElControl(true);
    const porVincular = await vender([productoId]);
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

describe('con el mes de la venta ya cerrado', () => {
  it('lo que volvió entra como devolución con fecha de hoy', async () => {
    const mesAnterior = primerDiaDelMes(-1);
    const { articuloId, productoId } = await articuloALaVenta(0);
    const compra = await entrada(e.cuenta.propietario, {
      bodegaId,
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

    const anulada = await anular(venta.cuerpo, { volvio: true }, e.cuenta.propietario);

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
