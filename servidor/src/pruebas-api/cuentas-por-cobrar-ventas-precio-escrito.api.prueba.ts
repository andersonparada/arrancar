/**
 * PRECIO-VENTA: escribir el precio al vender sin factura. Sin el permiso se rechaza; subir es libre; bajar es como un
 * descuento (topes, permiso o autorización); la línea guarda el precio normal y todo lo demás sigue con el cobrado.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  anular,
  articuloALaVenta,
  crearProducto,
  darPermiso,
  prepararDescarga,
  quitarPermiso,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { devolver, permitirDevolver } from './ventas-con-devolucion.soporte.js';
import { funciones, nuevoCliente, pedidoCon } from './ventas-vcj8.soporte.js';
import {
  controles,
  iniciarContabilidad,
  lineasGuardadas,
  saldosDe,
  type CuentasDeLaVenta,
} from './ventas-precio-escrito.soporte.js';
import { autorizarVenta, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const ESCRIBIR = `${P}.ventas.escribir-precio`;
const INICIO = `${HOY.slice(0, 4)}-01-01`;
const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
/** Un artículo con existencia cuyo precio normal es Q100.00. */
let quintal: string;
let cuentas: CuentasDeLaVenta;

const linea = (precioAlVender: string | undefined, cambios: Record<string, unknown> = {}) => ({
  productoId: quintal,
  cantidad: '2',
  ...(precioAlVender === undefined ? {} : { precioAlVender }),
  ...cambios,
});

const venta = (lineas: unknown[], total: string, cambios: Record<string, unknown> = {}) =>
  ventaDe(e, { lineas, pagos: [{ medioId: e.medios.efectivo, monto: total }], ...cambios });

const autorizar = (clave: string, montoEnCentavos: number) =>
  autorizarVenta(e, { accion: 'descuento', referencia: clave, montoEnCentavos });

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'PrecioEscrito', ['contabilidad']);
  const { articuloId } = await articuloALaVenta(e, 200);
  quintal = await crearProducto(e, { articuloId, precio: '100.00' });
  cuentas = await iniciarContabilidad(e);
});

describe('sin el permiso de escribir el precio', () => {
  it('un precio distinto se rechaza, también con el permiso de descontar; nunca se ignora', async () => {
    const sin = await e.vendedor.post(VENTAS, venta([linea('120.00')], '240.00'));
    await darPermiso(e, e.vendedorId, `${P}.ventas.descontar`);
    const conDescontar = await e.vendedor.post(VENTAS, venta([linea('80.00')], '160.00'));
    await quitarPermiso(e, e.vendedorId, `${P}.ventas.descontar`);

    expect([sin.estado, sin.cuerpo.error.codigo]).toEqual([403, 'sin_permiso']);
    expect([conDescontar.estado, conDescontar.cuerpo.error.codigo]).toEqual([403, 'sin_permiso']);
    const vencidos = await e.vendedor.post(`/api/${P}/lotes-vencidos/venta`, {
      ...{ tipo: 'venta', cajaId: e.cajaId, claveDeIdempotencia: randomUUID(), lineas: [linea('80.00')] },
    });
    expect(vencidos.estado).toBe(403);
  });

  it('el precio igual al normal es una venta cualquiera', async () => {
    const respuesta = await e.vendedor.post(VENTAS, venta([linea('100.00')], '200.00'));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.lineas[0]).toMatchObject({ precioUnitario: '100.00', precioDeReferencia: null });
  });
});

describe('con el permiso', () => {
  beforeAll(() => darPermiso(e, e.vendedorId, ESCRIBIR));

  it('subir es libre: guarda el precio normal, lo audita, no toca el producto y Contabilidad cuadra', async () => {
    const antes = await saldosDe(e, cuentas);

    const respuesta = await e.vendedor.post(VENTAS, venta([linea('112.00')], '224.00'));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ total: '224.00', descuento: '0.00' });
    expect(respuesta.cuerpo.lineas[0]).toMatchObject({ precioUnitario: '112.00', precioDeReferencia: '100.00' });
    expect(await lineasGuardadas(respuesta.cuerpo.id)).toEqual([
      { precio_unitario: '112.00', precio_de_referencia: '100.00', rebaja_autorizada_por: null },
    ]);
    const [rastro] = await comoPropietario<{ anterior: unknown }>(
      `select anterior from core.auditoria where recurso = 'cuentas-por-cobrar.ventas' and registro_id = $1`,
      [respuesta.cuerpo.id],
    );
    expect(rastro!.anterior).toMatchObject({
      preciosEscritos: [{ precioNormal: '100.00', precioEscrito: '112.00', diferencia: '24.00' }],
      autorizadoPor: null,
    });
    const despues = await saldosDe(e, cuentas);
    expect([despues.caja - antes.caja, despues.ventas - antes.ventas]).toEqual([22_400, -22_400]);
    const producto = await comoPropietario<{ precio: string }>(
      'select precio from cuentas_por_cobrar.productos where id = $1',
      [quintal],
    );
    expect(producto[0]!.precio).toBe('100.00');
  });

  it('bajar pide la autorización por la suma de las rebajas: lo que sube una línea no compensa', async () => {
    const { articuloId } = await articuloALaVenta(e, 10);
    const otro = await crearProducto(e, { articuloId, precio: '100.00' });
    const cuerpo = venta([linea('80.00'), linea('130.00', { productoId: otro })], '420.00');

    const sin = await e.vendedor.post(VENTAS, cuerpo);
    const deOtroMonto = await e.vendedor.post(VENTAS, {
      ...cuerpo,
      autorizacionDeDescuentoId: await autorizar(cuerpo.claveDeIdempotencia, 100),
    });
    const con = await e.vendedor.post(VENTAS, {
      ...cuerpo,
      autorizacionDeDescuentoId: await autorizar(cuerpo.claveDeIdempotencia, 4000),
    });

    expect([sin.estado, sin.cuerpo.error.codigo]).toEqual([422, 'descuento_sin_permiso']);
    expect(deOtroMonto.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect(con.estado, JSON.stringify(con.cuerpo)).toBe(201);
    expect((await lineasGuardadas(con.cuerpo.id)).map((l) => l.rebaja_autorizada_por)).toEqual([e.encargadoId, null]);
  });

  it('dentro del tope sin permiso queda a nombre de quien vende; sobre el máximo no pasa', async () => {
    await controles(e, 25, 30);
    const dentro = await e.vendedor.post(VENTAS, venta([linea('80.00')], '160.00'));
    const sobre = await e.vendedor.post(VENTAS, venta([linea('60.00')], '120.00'));
    await controles(e, 0, 100);

    expect(dentro.estado, JSON.stringify(dentro.cuerpo)).toBe(201);
    expect((await lineasGuardadas(dentro.cuerpo.id))[0]!.rebaja_autorizada_por).toBe(e.vendedorId);
    expect([sobre.estado, sobre.cuerpo.error.codigo]).toEqual([422, 'descuento_sobre_el_maximo']);
  });

  it('precio cero, con descuento o en un combo se rechazan', async () => {
    const cero = await e.vendedor.post(VENTAS, venta([linea('0')], '1.00'));
    const conDescuento = await e.vendedor.post(
      VENTAS,
      venta([linea('120.00', { descuento: { tipo: 'porcentaje', valor: '20' } })], '192.00'),
    );
    const combo = await e.vendedor.post(
      VENTAS,
      venta([{ productoId: e.productos.combo, cantidad: '1', precioAlVender: '15.00' }], '15.00'),
    );

    expect(cero.cuerpo.error.codigo).toBe('linea_sin_precio');
    expect(conDescuento.cuerpo.error.codigo).toBe('venta_invalida');
    expect(combo.cuerpo.error.codigo).toBe('venta_invalida');
  });

  it('el reintento con la misma clave responde la venta; con otro precio es un error', async () => {
    const cuerpo = venta([linea('110.00')], '220.00');

    const primera = await e.vendedor.post(VENTAS, cuerpo);
    const repetida = await e.vendedor.post(VENTAS, cuerpo);
    const otroPrecio = await e.vendedor.post(VENTAS, { ...cuerpo, lineas: [linea('111.00')] });

    expect(repetida.cuerpo.id).toBe(primera.cuerpo.id);
    expect(otroPrecio.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
  });

  it('devolver una parte y anular usan el precio escrito', async () => {
    await permitirDevolver(e);
    const antes = await saldosDe(e, cuentas);
    const vendida = (await e.vendedor.post(VENTAS, venta([linea('150.00')], '300.00'))).cuerpo;

    // El turno es del propietario: devolviendo él no hace falta que lo acepte otra persona.
    const devolucion = await devolver(e, vendida.id, {
      quien: e.cuenta.propietario,
      claveDeIdempotencia: randomUUID(),
      lineas: [{ lineaId: vendida.lineas[0].id, cantidad: '1' }],
      motivo: 'La trajo de vuelta',
      medioId: e.medios.efectivo,
      recibidoPor: 'Juan Pérez',
    });
    const otra = (await e.vendedor.post(VENTAS, venta([linea('150.00')], '300.00'))).cuerpo;
    const anulada = await anular(e, otra, { mercaderia: { volvio: true } });

    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    expect(devolucion.cuerpo.total).toBe('150.00');
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const despues = await saldosDe(e, cuentas);
    expect(despues.ventas - antes.ventas).toBe(-15_000);
    expect(despues.caja - antes.caja).toBe(15_000);
  });

  it('al crédito el cargo es por el precio escrito, y un pedido no se recalcula al entregar', async () => {
    await funciones(e.cuenta.empresaId, { cartera: true, credito: true });
    await comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [
      e.formaId,
    ]);
    const clienteId = await nuevoCliente(e, 'Coyote');
    const { propietario } = e.cuenta;

    const fiada = await propietario.post(
      VENTAS,
      venta([linea('130.00')], '0', { clienteId, condicion: 'credito', pagos: [] }),
    );
    const pedido = await propietario.post(VENTAS, venta([linea('130.00')], '260.00', pedidoCon(clienteId)));
    await comoPropietario('update cuentas_por_cobrar.productos set precio = 90 where id = $1', [quintal]);
    const entregado = await propietario.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, {
      motivoDeControl: 'pendiente_de_fel',
    });
    await comoPropietario('update cuentas_por_cobrar.productos set precio = 100 where id = $1', [quintal]);

    expect(fiada.estado, JSON.stringify(fiada.cuerpo)).toBe(201);
    const [cargo] = await comoPropietario<{ monto: string }>(
      `select d.total as monto from cuentas_por_cobrar.ventas v
         join cuentas_por_cobrar.documentos d on d.id = v.cargo_id where v.id = $1`,
      [fiada.cuerpo.id],
    );
    expect(cargo!.monto).toBe('260.00');
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(entregado.cuerpo).toMatchObject({ total: '260.00' });
    expect(entregado.cuerpo.lineas[0]).toMatchObject({ precioUnitario: '130.00', precioDeReferencia: '100.00' });
  });

  it('el reporte separa los precios escritos con rebajas y alzas por vendedor', async () => {
    const respuesta = await e.cuenta.propietario.get(
      `/api/${P}/reportes/descuentos-y-anulaciones?desde=${INICIO}&hasta=${HOY}`,
    );
    const secciones = respuesta.cuerpo.secciones as { clave: string; filas: Record<string, string>[] }[];
    const filas = secciones.find((s) => s.clave === 'precios-escritos')!.filas;

    expect(filas).toContainEqual(expect.objectContaining({ precioNormal: '100.00', precioEscrito: '112.00' }));
    expect(filas.some((fila) => fila.autorizadaPor)).toBe(true);
    expect(secciones.find((s) => s.clave === 'precios-por-vendedor')!.filas.length).toBeGreaterThan(0);
  });

  it('otra empresa no ve la venta ni vende con un producto ajeno', async () => {
    const hecha = (await e.vendedor.post(VENTAS, venta([linea('101.00')], '202.00'))).cuerpo;
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'PrecioAjeno',
      usuario: 'propietarioprecioajeno',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });

    const leida = await otra.propietario.get(`${VENTAS}/${hecha.id}`);
    const vendida = await otra.propietario.post(VENTAS, venta([linea('101.00')], '202.00'));

    expect(leida.estado).toBe(404);
    expect(vendida.estado).toBe(404);
  });
});
