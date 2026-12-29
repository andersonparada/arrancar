/** PRO-6: estado de costo de producción y costo y margen con ventas (casos C e I de `PRODUCCION.md` §14.1). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { anotar, gasto, lote } from './soporte/escenario-de-lotes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import { conUnidades } from './soporte/escenario-de-produccion.js';
import {
  bananaSplit,
  prepararVentaConReceta,
  venderEnEfectivo,
  type EscenarioConReceta,
} from './soporte/escenario-de-venta-con-receta.js';
import { crearProducto } from './ventas-con-descarga.soporte.js';
import { VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const PERIODO = `desde=2026-01-01&hasta=${HOY}`;

const entorno = usarEntornoApi();
let e: EscenarioConReceta;

beforeAll(async () => {
  e = await prepararVentaConReceta(entorno, 'Reportes');
  await fijarVariable(entorno, e, { clave: 'produccion.costos.incluir_mano_de_obra', valor: true });
  const produccion = await conUnidades(e);
  const m = await prepararMermelada(produccion);
  await anotar(e.cuenta.propietario, lote(produccion, m, { consumos: gasto(m, { fresaUsada: '80' }) }));
  const frasco = await crearProducto(e, {
    ...{ tipo: 'articulo', articuloId: m.producto, descarga: 'existencia', precio: '30.00' },
  });
  const [{ id: loteId }] = (await comoPropietario<{ id: string }>(
    `select lote_id as id from produccion.ordenes where empresa_id = $1`,
    [e.cuenta.empresaId],
  )) as [{ id: string }];
  const split = await bananaSplit(e);
  const frascos = ventaDe(e, {
    lineas: [{ productoId: frasco, cantidad: '30', loteId }],
    pagos: [{ medioId: e.medios.efectivo, monto: '900.00' }],
  });
  const vendidos = await e.vendedor.post(VENTAS, frascos);
  expect(vendidos.estado, JSON.stringify(vendidos.cuerpo)).toBe(201);
  const helado = await venderEnEfectivo(e, [{ productoId: split.productoId, precio: 35 }]);
  expect(helado.estado, JSON.stringify(helado.cuerpo)).toBe(201);
});

async function ver(clave: string) {
  const respuesta = await e.cuenta.propietario.get(`/api/produccion/reportes/${clave}?${PERIODO}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

describe('estado de costo de producción (caso I)', () => {
  it('1,361.83 de producción; menos 929.80 en bodega, 432.03 vendidos', async () => {
    const reporte = await ver('estado-de-costo');
    const montos = (filas: { concepto: string; monto: string }[]) =>
      Object.fromEntries(filas.map((f) => [f.concepto, f.monto]));

    expect(montos(reporte.filas)).toMatchObject({
      'Ingredientes e insumos usados en lotes': '1130.00',
      'Mano de obra': '150.00',
      'Gastos indirectos (gas, luz y otros)': '60.00',
      'Más: ingredientes de lo hecho al vender': '21.83',
      'Costo total de producción': '1361.83',
    });
    expect(montos(reporte.secciones[0].filas)).toEqual({
      'Costo total de producción': '1361.83',
      'Más: producto terminado al empezar': '0.00',
      'Menos: producto terminado al terminar': '929.80',
      'Costo de lo vendido': '432.03',
    });
  });
});

describe('costo y margen (caso C)', () => {
  const regimen = (cual: string) =>
    comoPropietario('update cuentas_por_cobrar.ventas set regimen_iva = $2 where empresa_id = $1', [
      e.cuenta.empresaId,
      cual,
    ]);
  const filas = async () => (await ver('costo-y-margen')).filas as Record<string, string>[];
  const split = async () => (await filas()).find((f) => f.seHace === 'Al vender');

  it('en el régimen general el split gana 9.42 sobre 31.25 y el frasco lleva su costo del kardex', async () => {
    await regimen('general');

    expect(await split()).toMatchObject({ hecho: '1', costo: '21.83', venta: '31.25', ganancia: '9.42' });
    expect((await filas()).find((f) => f.seHace === 'Por lote')).toMatchObject({
      ...{ hecho: '98', costo: '1340.00', unitario: '13.67', vendido: '30', costoVendido: '410.20' },
    });
  });

  it('como pequeño contribuyente no se le quita IVA a la venta y se estima el 5 %', async () => {
    await regimen('pequeno_contribuyente');

    expect(await split()).toMatchObject({ venta: '35.00', ganancia: '13.17', impuesto: '1.75', queda: '11.42' });
  });
});
