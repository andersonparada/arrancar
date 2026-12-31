/** PRO-8c: de dónde sale el precio (Ventas o la receta), el IVA, la partida y el lote de un solo producto igual que antes. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { anotar, anular, lote } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  PESOS,
  comprarBase,
  costosDe,
  loteDeVarios,
  prepararDespiece,
  type Sale,
} from './soporte/escenario-de-lotes-de-varios.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'preciosdevarios', { otrosModulos: ['cuentas-por-cobrar'] });
});

const propietario = () => h.e.cuenta.propietario;

/** Los precios del caso A con el 12 % adentro. */
const conIva = (precio: string) => (Number(precio) * 1.12).toFixed(2);
const CANAL_CON_IVA: Sale[] = CANAL.map((sale) => ({ ...sale, precio: conIva(sale.precio), sinIva: false }));

async function venderComo(articuloId: string, precio: string, cambios: Record<string, unknown> = {}) {
  const respuesta = await propietario().post('/api/cuentas-por-cobrar/productos', {
    ...{ nombre: `Corte ${articuloId} ${precio}`, codigo: null, tipo: 'articulo', articuloId, descarga: null },
    ...{ precio, categoriaDeVenta: null, conceptoDeIngresoId: null, claseFiscal: 'gravada' },
    ...{ activo: true, componentes: [] },
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

describe('el precio con que se reparte', () => {
  it('en régimen general los de la receta van sin IVA y la partida cuadra, con lo dañado en faltantes', async () => {
    const d = await prepararDespiece(h.e, { salen: CANAL_CON_IVA });
    await comprarBase(h.e, d);
    const datos = loteDeVarios(h.e, d, { salieron: { ...PESOS, segunda: '110' }, danado: { segunda: '10' } });
    let ordenId = '';

    const cambios = await h.cambios(['materia', 'producto', 'perdidas', 'variacion'], async () => {
      const { orden } = await anotar(propietario(), datos);
      ordenId = orden.id;
      expect(costosDe(d, orden)).toMatchObject({ lomos: '1589.90', hueso: '340.00' });
      expect(orden.productos[0].precioUsado).toBe('45.000000');
      expect((await aprobarAjuste(h.aprobador, orden.perdidas[0].ajusteId)).estado).toBe(200);
    });

    expect(cambios).toEqual([-864_000, 864_000 - 21_199, 21_199, 0]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
    expect(ordenId).not.toBe('');
  });

  it('manda el de Ventas, salvo «Usar siempre», precio pactado o dos productos', async () => {
    const salen: Sale[] = [
      { nombre: 'carne', precio: '26' },
      { nombre: 'tocino', precio: '13' },
      { nombre: 'pecho', precio: '20' },
    ];
    const d = await prepararDespiece(h.e, { salen, tanda: '165', normal: null });
    await comprarBase(h.e, d, { cantidad: '165', costoTotal: '2310.00' });
    await venderComo(d.ids.carne!, '33.60');
    await venderComo(d.ids.tocino!, '15.68', { precioAlVender: true });
    await venderComo(d.ids.pecho!, '99.00');
    await venderComo(d.ids.pecho!, '98.00');
    const salieron = { carne: '99', tocino: '35', pecho: '26' };

    const { orden } = await anotar(propietario(), loteDeVarios(h.e, d, { usada: '165', salieron }));

    expect(orden.productos.map((p: Record<string, string>) => [p.origenDelPrecio, p.precioUsado])).toEqual([
      ['ventas', '30.000000'],
      ['receta', '13.000000'],
      ['receta', '20.000000'],
    ]);
  });
});

describe('el lote de un solo producto', () => {
  it('da las mismas cifras de siempre y su fila de producto lleva todo el costo', async () => {
    const m = await prepararMermelada(h.e);

    const { orden } = await anotar(propietario(), lote(h.e, m));

    // La mermelada: 600.00 de fresa (75 lb), 180.00 de azúcar, 60.00 de pectina, 250.00 de frascos, 150.00 y 60.00.
    expect(orden.costos).toMatchObject({ costoTotal: '1300.00', costoPorUnidad: '13.27', costoEsperado: '1274.00' });
    expect(orden).toMatchObject({ rinde: 'un_producto', cantidadProducida: '98.0000' });
    expect(orden.productos).toMatchObject([
      { costo: '1300.00', cantidadBuena: '98.0000', precioUsado: null, loteCodigo: orden.loteCodigo },
    ]);
    expect((await anular(propietario(), orden.id)).estado).toBe(200);
  });

  it('no admite lista de productos', async () => {
    const m = await prepararMermelada(h.e);
    const productos = [{ articuloId: m.producto, cantidadBuena: '1' }];

    const respuesta = await propietario().post('/api/produccion/ordenes', lote(h.e, m, { productos }));

    expect(respuesta.cuerpo.error.mensaje).toContain('un solo producto');
  });
});
