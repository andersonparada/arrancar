/**
 * VCJ-7: la rentabilidad de lo vendido sin existencia y descargado después, con la venta vigente o anulada en un período
 * posterior. El ingreso y el costo entran juntos y una sola vez.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { descargar, lineaPendiente, ventaDelLote } from './soporte/escenario-de-lotes-a-la-venta.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';
import {
  anular,
  crearProducto,
  darAccesoALaBodega,
  darPermiso,
  ingresar,
  ponerBodegaEnLaCaja,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
let e: EscenarioConDescarga;
let productoId: string;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Anuladas tarde');
  e = { ...x.ventas, referencias: x.referencias, bodegaId: x.bodegaId };
  await ponerBodegaEnLaCaja(e, e.cajaId, 'Caja uno');
  await darAccesoALaBodega(e);
  // La merma aprueba el faltante: quien autoriza necesita ese permiso.
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.aprobar');
  productoId = await crearProducto(e, { articuloId: x.maizId });
});

const ENTREGA = 'desde=2026-12-01&hasta=2026-12-31';
const DESPUES = 'desde=2027-01-01&hasta=2027-01-31';

async function cifrasDe(periodo: string) {
  const respuesta = await x.propietario.get(`${RUTA_DE_REPORTES}/rentabilidad?${periodo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const fila = (respuesta.cuerpo as ReporteLeido).filas.find((f) => f.ciclo === 'LOT-CIC');
  return { ingresos: Number(fila?.ingresos ?? 0), costo: Number(fila?.costoVendido ?? 0) };
}

const porPeriodo = async () => ({ entrega: await cifrasDe(ENTREGA), despues: await cifrasDe(DESPUES) });
type PorPeriodo = Awaited<ReturnType<typeof porPeriodo>>;

const cambio = (antes: PorPeriodo, ahora: PorPeriodo, periodo: keyof PorPeriodo) => ({
  ingresos: Math.round((ahora[periodo].ingresos - antes[periodo].ingresos) * 100) / 100,
  costo: Math.round((ahora[periodo].costo - antes[periodo].costo) * 100) / 100,
});

/** 100 de maíz por Q1,000.00 que no hay en bodega: entran después y se descargan desde «Por descargar». */
async function venderYDescargarDespues() {
  const vendida = await e.vendedor.post(VENTAS, ventaDelLote(e, { productoId, loteId: x.loteId, cantidad: 100 }));
  expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
  const ventaId = vendida.cuerpo.id as string;
  await comoPropietario('update cuentas_por_cobrar.ventas set regimen_iva = null where id = $1', [ventaId]);
  const { lineaId } = await lineaPendiente(e, ventaId);
  await ingresar(e, { articuloId: x.maizId, cantidad: 100, loteId: x.loteId, fecha: '2026-12-10' });
  // Se mide ya con la entrada: en el mismo día, recalcula el costo de las ventas anteriores.
  const antes = await porPeriodo();
  const hecha = await descargar(e, [{ lineaId, lotes: [{ loteId: x.loteId, cantidad: '100' }] }]);
  expect(hecha, JSON.stringify(hecha)).toMatchObject([{ descargada: true }]);
  const [kardex] = await comoPropietario<{ costo: string }>(
    `select (-sum(m.costo_total))::text as costo from cuentas_por_cobrar.lineas_de_venta l
       join inventarios.movimientos m on m.documento_id = l.documento_de_inventario_id and m.vigente
      where l.id = $1`,
    [lineaId],
  );
  const completa = { ingresos: 1000, costo: Number(kardex!.costo) };
  expect(completa.costo).toBeGreaterThan(0);
  return { antes, completa, venta: vendida.cuerpo as { id: string; total: string } };
}

/** Anula hoy y deja la anulación en enero, el período posterior. */
async function anularDespues(venta: { id: string; total: string }, mercaderia: Record<string, unknown>) {
  const anulada = await anular(e, venta, { mercaderia });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  await comoPropietario(`update cuentas_por_cobrar.ventas set fecha_de_anulacion = '2027-01-15' where id = $1`, [
    venta.id,
  ]);
}

const NADA = { ingresos: 0, costo: 0 };

describe('rentabilidad de lo descargado después', () => {
  it('vigente: entra una sola vez, en el período de la entrega', async () => {
    const { antes, completa } = await venderYDescargarDespues();
    const ahora = await porPeriodo();

    expect(cambio(antes, ahora, 'entrega')).toEqual(completa);
    expect(cambio(antes, ahora, 'despues')).toEqual(NADA);
  });

  it('anulada después sin que volviera: la entrega no cambia y el período de la anulación resta', async () => {
    const { antes, completa, venta } = await venderYDescargarDespues();

    await anularDespues(venta, { volvio: false, causa: 'merma' });
    const ahora = await porPeriodo();

    expect(cambio(antes, ahora, 'entrega')).toEqual(completa);
    expect(cambio(antes, ahora, 'despues')).toEqual({ ingresos: -completa.ingresos, costo: -completa.costo });
  });

  it('anulada con la mercadería de vuelta y el mes abierto: salen juntos ingreso y costo', async () => {
    const { antes, venta } = await venderYDescargarDespues();

    await anularDespues(venta, { volvio: true });
    const ahora = await porPeriodo();

    expect(cambio(antes, ahora, 'entrega')).toEqual(NADA);
    expect(cambio(antes, ahora, 'despues')).toEqual(NADA);
  });
});
