/** PRO-6: estado de costo de producción y costo y margen con ventas (casos C e I de `PRODUCCION.md` §14.1). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { articulo, RECETAS, renglon } from './soporte/escenario-de-produccion.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { prepararReporteConVentas } from './soporte/escenario-de-reporte-con-ventas.js';
import type { EscenarioConReceta } from './soporte/escenario-de-venta-con-receta.js';

const PERIODO = `desde=2026-01-01&hasta=${HOY}`;

const entorno = usarEntornoApi();
let e: EscenarioConReceta;
let insumoGastado: string;

beforeAll(async () => {
  const preparado = await prepararReporteConVentas(entorno, 'Reportes');
  ({ e } = preparado);
  insumoGastado = preparado.m.fresa;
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

/** Una receta de varios sin publicar, con esos artículos entre sus productos. */
async function guardarBorradorDeVarios(productos: { articuloId: string; unidadId: string }[]) {
  const unidadId = e.unidades.libra;
  const base = await articulo(e as never, unidadId);
  const respuesta = await e.cuenta.propietario.post(RECETAS, {
    ...{ rinde: 'varios', nombre: 'Borrador de varios', seHace: 'por_lote' },
    version: {
      ...{ rendimiento: '100', unidadId, rendimientoNormal: '3.5' },
      renglones: [{ ...renglon({ articuloId: base, cantidad: '100', unidadId }), esBase: true }],
      productos: productos.map((producto) => ({ ...producto, clase: 'principal', precioDeReferencia: '10' })),
    },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

describe('un borrador de receta de varios productos', () => {
  it('no cambia el estado de costo ni el costo y margen', async () => {
    const antes = [await ver('estado-de-costo'), await ver('costo-y-margen')];
    const [{ id: alVender }] = (await comoPropietario<{ id: string }>(
      `select articulo_id as id from produccion.recetas where empresa_id = $1 and se_hace = 'al_vender'`,
      [e.cuenta.empresaId],
    )) as [{ id: string }];

    await guardarBorradorDeVarios([
      { articuloId: alVender, unidadId: e.unidades.unidad },
      { articuloId: insumoGastado, unidadId: e.unidades.libra },
    ]);

    expect([await ver('estado-de-costo'), await ver('costo-y-margen')]).toEqual(antes);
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

  it('como pequeño contribuyente no se le quita IVA y se estima el 5 %; el costo es el de las compras ya hechas', async () => {
    await regimen('pequeno_contribuyente');

    expect(await split()).toMatchObject({ venta: '35.00', ganancia: '13.17', impuesto: '1.75', queda: '11.42' });
  });
});
