/**
 * PRECIO-VENTA-2: el precio que se pacta en cada venta, el animal en pie que no pasa por bodega y el aviso de que la
 * venta ya estaba guardada.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  articuloALaVenta,
  darPermiso,
  PRODUCTOS,
  prepararDescarga,
  quitarPermiso,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { devolver, permitirDevolver } from './ventas-con-devolucion.soporte.js';
import { controles, lineasGuardadas } from './ventas-precio-escrito.soporte.js';
import { autorizarVenta, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const ESCRIBIR = `${P}.ventas.escribir-precio`;
const INICIO = `${HOY.slice(0, 4)}-01-01`;
const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
/** Res en pie: el menor sin autorización es Q5,000.00 y no pasa por bodega. */
let res: string;
/** Cerdo en pie: sin menor precio. */
let cerdo: string;

const animal = (nombre: string, cambios: Record<string, unknown> = {}) => ({
  nombre,
  codigo: null,
  tipo: 'bien_sin_existencia',
  articuloId: null,
  descarga: null,
  precio: '5000.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  precioAlVender: true,
  fueraDeBodega: true,
  ...cambios,
});

const linea = (productoId: string, precioAlVender?: string, cambios: Record<string, unknown> = {}) => ({
  productoId,
  cantidad: '1',
  ...(precioAlVender === undefined ? {} : { precioAlVender }),
  ...cambios,
});

const venta = (lineas: unknown[], total: string, cambios: Record<string, unknown> = {}) =>
  ventaDe(e, { lineas, pagos: [{ medioId: e.medios.efectivo, monto: total }], ...cambios });

async function crear(datos: Record<string, unknown>): Promise<string> {
  const respuesta = await e.cuenta.propietario.post(PRODUCTOS, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'PrecioPactado');
  // Cobrar miles en la caja con turno no pide otra persona: el tope de efectivo es de la caja directa.
  res = await crear(animal('Res en pie'));
  cerdo = await crear(animal('Cerdo en pie', { precio: '' }));
});

describe('registrar el producto', () => {
  it('el precio cero solo vale con «el precio se pacta en cada venta»', async () => {
    const sin = await e.cuenta.propietario.post(
      PRODUCTOS,
      animal('Sin casilla', { precio: '0', precioAlVender: false }),
    );
    const { cuerpo } = await e.cuenta.propietario.get(`${PRODUCTOS}/${cerdo}`);

    expect([sin.estado, sin.cuerpo.error.codigo]).toEqual([400, 'producto_invalido']);
    expect(cuerpo).toMatchObject({ precio: '0.00', precioAlVender: true, fueraDeBodega: true });
  });

  it('no sirve en un combo ni como componente, y la bodega solo se salta sin existencia', async () => {
    const combo = await e.cuenta.propietario.post(PRODUCTOS, {
      ...animal('Combo de res', { tipo: 'combo', fueraDeBodega: false }),
      componentes: [{ productoId: e.productos.corte, cantidad: '1' }],
    });
    const conPactado = await e.cuenta.propietario.post(PRODUCTOS, {
      ...animal('Combo con res', { tipo: 'combo', precioAlVender: false, fueraDeBodega: false }),
      componentes: [{ productoId: res, cantidad: '1' }],
    });
    const servicio = await e.cuenta.propietario.post(PRODUCTOS, animal('Flete', { tipo: 'servicio' }));

    expect([combo.estado, conPactado.estado, servicio.estado]).toEqual([400, 400, 400]);
  });

  it('marcar «No pasa por bodega» exige su permiso y que no haya un artículo con ese nombre', async () => {
    const { articuloId } = await articuloALaVenta(e, 0);
    const [articulo] = await comoPropietario<{ nombre: string }>(
      'select nombre from inventarios.articulos where id = $1',
      [articuloId],
    );
    await darPermiso(e, e.vendedorId, `${P}.productos.crear`);
    const sinPermiso = await e.vendedor.post(PRODUCTOS, animal('Ternera en pie'));
    await quitarPermiso(e, e.vendedorId, `${P}.productos.crear`);
    const mismoNombre = await e.cuenta.propietario.post(PRODUCTOS, animal(articulo!.nombre.toUpperCase()));

    expect([sinPermiso.estado, sinPermiso.cuerpo.error.codigo]).toEqual([403, 'sin_permiso']);
    expect(mismoNombre.cuerpo.error.mensaje).toContain('Ya hay un artículo de bodega');
  });

  it('un bien viejo sin la casilla sigue sin venderse con el control encendido', async () => {
    const respuesta = await e.vendedor.post(VENTAS, venta([linea(e.productos.bien)], '20.00'));

    expect(respuesta.cuerpo.error.codigo).toBe('producto_por_vincular');
    expect(respuesta.cuerpo.error.mensaje).toContain('No pasa por bodega');
  });

  it('cambiar el mínimo o la casilla queda en la auditoría', async () => {
    const id = await crear(animal('Toro en pie'));
    await e.cuenta.propietario.put(`${PRODUCTOS}/${id}`, animal('Toro en pie', { precio: '7000.00' }));

    const filas = await comoPropietario(
      `select 1 from core.auditoria where recurso = 'cuentas-por-cobrar.productos' and registro_id = $1 and accion = 'corregir'`,
      [id],
    );
    expect(filas.length).toBeGreaterThanOrEqual(2);
  });
});

describe('vender a precio pactado', () => {
  it('sin el permiso se rechaza, también cobrando justo el mínimo', async () => {
    const respuesta = await e.vendedor.post(VENTAS, venta([linea(res, '5000.00')], '5000.00'));

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([403, 'sin_permiso']);
    expect(respuesta.cuerpo.error.mensaje).toContain('No puede escribir precios');
  });

  it('con el permiso: hay que escribirlo; del mínimo para arriba nadie más autoriza y el animal sale sin bodega', async () => {
    await darPermiso(e, e.vendedorId, ESCRIBIR);
    const vacio = await e.vendedor.post(VENTAS, venta([linea(res)], '5000.00'));
    const igual = await e.vendedor.post(VENTAS, venta([linea(res, '5000.00')], '5000.00'));
    const sobre = await e.vendedor.post(VENTAS, venta([linea(res, '6000.00')], '6000.00'));

    expect(vacio.cuerpo.error.mensaje).toBe('Escriba el precio que pactaron por Res en pie.');
    expect(igual.estado, JSON.stringify(igual.cuerpo)).toBe(201);
    expect(sobre.estado, JSON.stringify(sobre.cuerpo)).toBe(201);
    expect(igual.cuerpo.lineas[0]).toMatchObject({
      precioPactado: true,
      precioDeReferencia: null,
      estadoDeDescarga: 'no_aplica',
    });
    expect(await lineasGuardadas(igual.cuerpo.id)).toEqual([
      { precio_unitario: '5000.00', precio_de_referencia: '5000.00', rebaja_autorizada_por: null },
    ]);
  });

  it('debajo del mínimo pide lo mismo que un descuento', async () => {
    const cuerpo = venta([linea(res, '4000.00')], '4000.00');
    const sin = await e.vendedor.post(VENTAS, cuerpo);
    const autorizacionDeDescuentoId = await autorizarVenta(e, {
      accion: 'descuento',
      referencia: cuerpo.claveDeIdempotencia,
      montoEnCentavos: 100_000,
    });
    const con = await e.vendedor.post(VENTAS, { ...cuerpo, autorizacionDeDescuentoId });

    expect(sin.cuerpo.error.codigo).toBe('descuento_sin_permiso');
    expect((await lineasGuardadas(con.cuerpo.id))[0]!.rebaja_autorizada_por).toBe(e.encargadoId);
  });

  it('sin mínimo pide autorización por el total, y quien descuenta no la necesita', async () => {
    const sin = await e.vendedor.post(VENTAS, venta([linea(cerdo, '900.00')], '900.00'));
    const duena = await e.cuenta.propietario.post(VENTAS, venta([linea(cerdo, '900.00')], '900.00'));

    expect(sin.cuerpo.error.codigo).toBe('descuento_sin_permiso');
    expect(duena.estado, JSON.stringify(duena.cuerpo)).toBe(201);
  });

  it('pasar del máximo nombra el producto y el precio mínimo', async () => {
    await controles(e, 0, 30);
    const respuesta = await e.cuenta.propietario.post(VENTAS, venta([linea(res, '3000.00')], '3000.00'));
    await controles(e, 0, 100);

    expect(respuesta.cuerpo.error.mensaje).toContain('«Res en pie»');
    expect(respuesta.cuerpo.error.mensaje).toContain('Q3500.00');
  });

  it('no se ofrece en el menú del día', async () => {
    const menu = await e.cuenta.propietario.post(`/api/${P}/menus`, {
      nombre: 'Menú de animales',
      fecha: HOY,
      activo: true,
      renglones: [{ productoId: res, precioDelDia: null, cupo: null }],
    });

    expect(menu.cuerpo.error.mensaje).toContain('precio pactado');
  });

  it('el animal vendido se devuelve: solo regresa el dinero', async () => {
    await permitirDevolver(e);
    const vendida = (await e.cuenta.propietario.post(VENTAS, venta([linea(res, '5500.00')], '5500.00'))).cuerpo;
    const devolucion = await devolver(e, vendida.id, {
      quien: e.cuenta.propietario,
      claveDeIdempotencia: randomUUID(),
      lineas: [{ lineaId: vendida.lineas[0].id, cantidad: '1' }],
      motivo: 'Se echó atrás',
      medioId: e.medios.efectivo,
      recibidoPor: 'Juan Pérez',
    });

    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
  });

  it('el reporte no llama alza a lo pactado, ni compara sin mínimo, y resta lo devuelto', async () => {
    const respuesta = await e.cuenta.propietario.get(
      `/api/${P}/reportes/descuentos-y-anulaciones?desde=${INICIO}&hasta=${HOY}`,
    );
    const { secciones, totales } = respuesta.cuerpo;
    const filas = secciones.find((s: { clave: string }) => s.clave === 'precios-escritos').filas;

    expect(totales).toContainEqual(expect.objectContaining({ clave: 'alzasDePrecio', valor: '0.00' }));
    expect(filas).toContainEqual(
      expect.objectContaining({ comparacion: 'Sin precio de comparación', diferencia: null }),
    );
    // La devuelta entera (Q5,500) ya no sale.
    expect(filas.some((f: { precioEscrito: string }) => f.precioEscrito === '5500.00')).toBe(false);
  });
});

describe('la clave de una venta que ya se guardó', () => {
  it('con otro contenido nombra la venta; con el mismo la responde', async () => {
    const cuerpo = venta([linea(res, '5200.00')], '5200.00');
    const primera = await e.cuenta.propietario.post(VENTAS, cuerpo);
    const repetida = await e.cuenta.propietario.post(VENTAS, cuerpo);
    const otra = await e.cuenta.propietario.post(VENTAS, {
      ...cuerpo,
      lineas: [linea(res, '5300.00')],
      pagos: [{ medioId: e.medios.efectivo, monto: '5300.00' }],
    });
    const ajena = await e.vendedor.post(VENTAS, { ...cuerpo, lineas: [linea(res, '5300.00')] });

    expect(repetida.cuerpo.id).toBe(primera.cuerpo.id);
    expect(otra.estado).toBe(409);
    expect(otra.cuerpo.error).toMatchObject({
      codigo: 'clave_de_idempotencia_reutilizada',
      detalles: { ventaId: primera.cuerpo.id, total: '5200.00', numero: primera.cuerpo.numeroImpreso },
    });
    // Otra persona no ve la venta por su clave: para ella es una venta nueva.
    expect(ajena.cuerpo.error?.detalles?.ventaId).toBeUndefined();
  });

  it('dos envíos a la vez dejan una sola venta', async () => {
    const cuerpo = venta([linea(res, '5100.00')], '5100.00');
    const [una, otra] = await Promise.all([
      e.cuenta.propietario.post(VENTAS, cuerpo),
      e.cuenta.propietario.post(VENTAS, cuerpo),
    ]);

    expect(una.estado, JSON.stringify(una.cuerpo)).toBeLessThan(300);
    expect(otra.cuerpo.id).toBe(una.cuerpo.id);
  });
});
