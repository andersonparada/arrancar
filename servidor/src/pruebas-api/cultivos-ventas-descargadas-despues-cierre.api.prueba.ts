/** VCJ-6, punto 12 (prueba 10): el ajuste del cierre toca también a lo vendido que se descargó desde «Por descargar». */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { descargar, lineaPendiente, ventaDelLote } from './soporte/escenario-de-lotes-a-la-venta.js';
import {
  aResultadosDelCierre,
  armarEscenarioDeMargen,
  cerrar,
  consumir,
  cosechar,
  filaDe,
  gastar,
  nuevoCaso,
  type EscenarioDeMargen,
} from './soporte/escenario-de-margen-tras-cierre.js';
import { trasladar } from './soporte/escenario-de-traslados.js';
import {
  articuloALaVenta,
  crearProducto,
  darAccesoALaBodega,
  estados,
  ingresar,
  ponerBodegaEnLaCaja,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-19T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeMargen;
let e: EscenarioConDescarga;

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Cierre tras descargar');
  e = { ...x.ventas, referencias: x.referencias, bodegaId: x.bodegaId };
  await ponerBodegaEnLaCaja(e, e.cajaId, 'Caja uno');
  await darAccesoALaBodega(e);
});

async function mover(
  origen: string,
  destino: string,
  renglon: { articuloId: string; loteId: string; cantidad: string },
): Promise<void> {
  const movido = await trasladar(x.propietario, { origen, destino, fecha: '2026-11-19', renglones: [renglon] });
  expect(movido.estado, JSON.stringify(movido.cuerpo)).toBe(201);
}

/**
 * Vende 60 del lote mientras está en otra bodega (queda por descargar), junto con un artículo que sí sale al vender, y
 * descarga la línea cuando el lote vuelve.
 */
async function venderYDescargarDespues(lote: { articuloId: string; loteId: string }): Promise<void> {
  const otra = await crearBodega(x.propietario);
  const otro = await articuloALaVenta(e, 0);
  await ingresar(e, { articuloId: otro.articuloId, cantidad: 5, fecha: '2026-11-19' });
  const productoId = await crearProducto(e, { articuloId: lote.articuloId });
  await mover(x.bodegaId, otra, { ...lote, cantidad: '80' });
  const venta = ventaDelLote(e, { productoId, loteId: lote.loteId, cantidad: 60 });
  venta.lineas.push({ productoId: otro.productoId, cantidad: '1' } as (typeof venta.lineas)[number]);
  venta.pagos = [{ medioId: e.medios.efectivo, monto: '610.00' }];
  const vendida = await e.vendedor.post(VENTAS, venta);
  expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
  expect(estados(vendida.cuerpo)).toEqual(['pendiente', 'hecha']);
  await comoPropietario('update cuentas_por_cobrar.ventas set regimen_iva = null where id = $1', [vendida.cuerpo.id]);
  await mover(otra, x.bodegaId, { ...lote, cantidad: '80' });
  const { lineaId } = await lineaPendiente(e, vendida.cuerpo.id as string);
  const hecha = await descargar(e, [{ lineaId, lotes: [{ loteId: lote.loteId, cantidad: '60' }] }]);
  expect(hecha, JSON.stringify(hecha)).toMatchObject([{ descargada: true }]);
}

describe('cierre con diferencia después de descargar lo vendido', () => {
  it('la parte vendida del ajuste entra en la rentabilidad y el total cuadra con Inventarios', async () => {
    const caso = await nuevoCaso(x);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    const lote = { articuloId: caso.articulos[0]!, loteId: loteId! };
    await consumir(x, { ...lote, cantidad: '20' });
    await venderYDescargarDespues(lote);
    await gastar(x, caso, { monto: '500', fecha: '2026-09-20' });

    // El cierre va un día después: en el mismo día el kardex pone el ajuste antes que las salidas.
    vi.setSystemTime(new Date('2026-11-20T18:00:00Z'));
    await cerrar(x, caso, '2026-11-20');

    const fila = await filaDe(x, caso);
    expect(fila).toMatchObject({
      ...{ ingresos: '600.00', costoVendido: '600.00', ajusteVendido: '300.00', ajusteOtras: '100.00' },
      margen: '-300.00',
    });
    expect(Number(fila.ajusteVendido) + Number(fila.ajusteOtras)).toBe(await aResultadosDelCierre(caso));
  });

  it('la parte vendida del deterioro cuenta aunque la venta se haya descargado después', async () => {
    vi.setSystemTime(new Date('2026-11-19T18:00:00Z'));
    const caso = await nuevoCaso(x, [{ papel: 'principal', precio: '2.00' }]);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    await venderYDescargarDespues({ articuloId: caso.articulos[0]!, loteId: loteId! });

    vi.setSystemTime(new Date('2026-11-20T18:00:00Z'));
    const { deterioro } = await cerrar(x, caso, '2026-11-20');

    expect(Number(deterioro)).toBe(800);
    const fila = await filaDe(x, caso);
    expect(fila).toMatchObject({ deterioroVendido: '480.00', deterioroOtros: '320.00' });
  });
});
