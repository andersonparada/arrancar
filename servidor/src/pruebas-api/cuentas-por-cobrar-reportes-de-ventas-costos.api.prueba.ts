/**
 * VCJ-7: el margen se calcula con el costo vigente del kardex y con el ingreso sin IVA, y lo que depende de las bodegas
 * sale PARCIAL para quien no las ve todas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import {
  articuloALaVenta,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const REPORTES = `/api/${P}/reportes`;
const PERIODO = `desde=${HOY}&hasta=${HOY}`;

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let articuloId: string;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Costosdelreporte');
  const articulo = await articuloALaVenta(e, 10);
  articuloId = articulo.articuloId;
  const venta = await vender(e, [articulo.productoId]);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  await comoPropietario("update cuentas_por_cobrar.ventas set regimen_iva = 'general' where empresa_id = $1", [
    e.cuenta.empresaId,
  ]);
});

const productos = async () => {
  const respuesta = await e.cuenta.propietario.get(`${REPORTES}/ventas-por-producto?${PERIODO}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.secciones[0].filas;
};

describe('costo y margen de «Ventas por producto»', () => {
  it('el ingreso va sin IVA y el costo es el del kardex', async () => {
    expect(await productos()).toEqual([
      expect.objectContaining({ ingreso: '20.00', ingresoSinIva: '17.86', costo: '4.00', margen: '13.86' }),
    ]);
  });

  it('una compra con fecha anterior que recalcula el promedio cambia el margen', async () => {
    const ayer = new Date(Date.parse(HOY) - 86_400_000).toISOString().slice(0, 10);
    const compra = await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: ayer,
      renglones: [{ articuloId, cantidad: '10', costoTotal: '60.00' }],
    });
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);

    expect(await productos()).toEqual([expect.objectContaining({ costo: '8.00', margen: '9.86' })]);
  });
});

describe('documentos por venta anulada', () => {
  it('sin ver todas las bodegas sale PARCIAL con su propia nota', async () => {
    for (const permiso of ['reportes-de-ventas.ver', 'cajas.ver-todas']) {
      await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
        e.cuenta.cuentaId,
        e.encargadoId,
        `${P}.${permiso}`,
      ]);
    }
    const ruta = `${REPORTES}/documentos-por-venta-anulada?${PERIODO}`;
    const completo = await e.cuenta.propietario.get(ruta);
    const parcial = await e.encargado.get(ruta);

    expect(completo.cuerpo.parcial).toBe(false);
    expect(parcial.cuerpo.parcial).toBe(true);
    expect(parcial.cuerpo.notas).toEqual([expect.stringContaining('bodegas')]);
  });
});

describe('costo de bodegas que no se ven', () => {
  const RUTAS = ['ventas-por-producto', 'descuentos-y-anulaciones'];
  const pedir = (cliente: typeof e.encargado, reporte: string) => cliente.get(`${REPORTES}/${reporte}?${PERIODO}`);

  it('sin ver costos no depende de las bodegas', async () => {
    for (const reporte of RUTAS) expect((await pedir(e.encargado, reporte)).cuerpo.parcial).toBe(false);
  });

  it('con «Ver costos» y sin todas las bodegas sale PARCIAL: lo vendido con pérdida podría faltar', async () => {
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      e.cuenta.cuentaId,
      e.encargadoId,
      `${P}.costos.ver`,
    ]);
    for (const reporte of RUTAS) {
      const parcial = await pedir(e.encargado, reporte);
      expect(parcial.cuerpo.parcial, JSON.stringify(parcial.cuerpo)).toBe(true);
      expect(parcial.cuerpo.notas).toContainEqual(expect.stringContaining('bodegas'));
      expect((await pedir(e.cuenta.propietario, reporte)).cuerpo.parcial).toBe(false);
    }
  });
});
