/** PRO-8e: lo que las pantallas de un lote de varios productos piden al servidor. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { FECHA, ORDENES, anotar } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  PESOS,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { articulo, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let unidadPorNombre: (nombre: string) => string;

beforeAll(async () => {
  ({ e } = await armarHechosDeLotes(entorno, 'pantallasdevarios', { otrosModulos: ['cuentas-por-cobrar'] }));
  const unidades = (await e.cuenta.propietario.get('/api/inventarios/unidades')).cuerpo;
  unidadPorNombre = (nombre) => unidades.find((u: { nombre: string }) => u.nombre === nombre).id;
});

const propietario = () => e.cuenta.propietario;

const propuestaDe = async (d: Despiece, preparada?: string) =>
  (
    await propietario().get(
      `${ORDENES}/propuesta?recetaId=${d.recetaId}&fecha=${FECHA}&bodegaDeInsumosId=${e.bodegaId}` +
        (preparada ? `&preparada=${preparada}` : ''),
    )
  ).cuerpo;

async function canal(): Promise<Despiece> {
  const d = await prepararDespiece(e, { salen: CANAL });
  await comprarBase(e, d);
  return d;
}

describe('la propuesta de un lote de varios productos', () => {
  it('trae lo que pesa una unidad de cada cosa, la existencia y lo demás que se puede agregar', async () => {
    const d = await canal();
    const extra = await articulo(e, unidadPorNombre('Kilogramo'));
    const sinPrecio = await articulo(e, unidadPorNombre('Kilogramo'));
    const venta = await propietario().post('/api/cuentas-por-cobrar/productos', {
      ...{ nombre: 'Lengua', codigo: null, tipo: 'articulo', articuloId: extra, descarga: null, precio: '30.00' },
      ...{ categoriaDeVenta: null, conceptoDeIngresoId: null, claseFiscal: 'gravada', activo: true, componentes: [] },
    });
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);

    const propuesta = await propuestaDe(d);

    expect(propuesta.ingredientes[0].opciones[0].librasPorUnidad).toBe('1');
    expect(propuesta.productos.map((p: { librasPorUnidad: string }) => p.librasPorUnidad)).toEqual(Array(6).fill('1'));
    expect(propuesta.enBodega).toEqual([{ articuloId: d.base, cantidad: '480.0000' }]);
    const otros = propuesta.otrosArticulos as { articuloId: string; librasPorUnidad: string }[];
    expect(Number(otros.find((o) => o.articuloId === extra)!.librasPorUnidad)).toBeCloseTo(2.2046, 3);
    expect(otros.map((o) => o.articuloId)).toEqual([extra]);
    expect(otros.some((o) => o.articuloId === sinPrecio)).toBe(false);
  });

  it('la existencia va en la unidad de la receta, aunque el artículo se cuente en otra', async () => {
    const libra = e.unidades.libra;
    const base = await articulo(e, libra);
    const d = await prepararDespiece(e, {
      ...{ salen: [{ nombre: 'molida', precio: '27' }], tanda: '10', unidadId: unidadPorNombre('Kilogramo') },
      ...{ base, normal: null },
    });
    await comprarBase(e, d, { cantidad: '220.462', costoTotal: '2000.00' });

    const propuesta = await propuestaDe(d, '10');

    expect(Number(propuesta.enBodega[0].cantidad)).toBeCloseTo(100, 2);
  });
});

describe('las medidas de volumen y el reporte', () => {
  it('la propuesta dice los litros de lo que se mide en volumen', async () => {
    const litro = unidadPorNombre('Litro');
    const leche = await articulo(e, litro);
    const d = await prepararDespiece(e, {
      ...{ salen: [{ nombre: 'queso', precio: '27' }], tanda: '100', unidadId: litro, base: leche, normal: null },
    });
    await comprarBase(e, d);

    const propuesta = await propuestaDe(d);

    expect(Number(propuesta.ingredientes[0].opciones[0].litrosPorUnidad)).toBe(1);
    expect(propuesta.ingredientes[0].opciones[0].librasPorUnidad).toBeNull();
    expect(propuesta.productos[0].litrosPorUnidad).toBeNull();
  });

  it('«Esperado contra real» los lista sin cantidad buena y manda al reporte de rendimiento', async () => {
    const d = await canal();
    await anotar(propietario(), loteDeVarios(e, d, { salieron: PESOS }));

    const reporte = (
      await propietario().get(`/api/produccion/reportes/esperado-contra-real?desde=${FECHA}&hasta=${FECHA}`)
    ).cuerpo;

    expect(reporte.notas.join(' ')).toContain('«Rendimiento de los lotes»');
    expect(reporte.filas.length).toBeGreaterThan(0);
    expect(reporte.filas.at(-1)).toMatchObject({ preparada: '480', buenos: null, danados: null, unidad: 'Libra' });
  });
});

describe('la ficha de un lote de varios productos', () => {
  it('dice cuántas libras entraron y salieron', async () => {
    const d = await canal();
    const { orden } = await anotar(propietario(), loteDeVarios(e, d, { salieron: PESOS }));

    const ficha = (await propietario().get(`${ORDENES}/${orden.id}`)).cuerpo;

    expect(ficha.pesos).toEqual({ entraron: '480.0000', salieron: '455.0000' });
    expect(ficha.consumos[0]).toMatchObject({ esBase: true });
  });
});
