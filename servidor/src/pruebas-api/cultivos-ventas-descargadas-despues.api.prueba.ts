/** VCJ-6, punto 2: lo vendido antes de registrar la cosecha entra en los reportes cuando se descarga. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { descargar, lineaPendiente, ventaDelLote } from './soporte/escenario-de-lotes-a-la-venta.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';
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

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
const HOY_FIJO = '2026-12-10';
let x: EscenarioDeLotes;
let e: EscenarioConDescarga;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Descargadas despues');
  e = { ...x.ventas, referencias: x.referencias, bodegaId: x.bodegaId };
  await ponerBodegaEnLaCaja(e, e.cajaId, 'Caja uno');
  await darAccesoALaBodega(e);
  await comoPropietario('update cuentas_por_cobrar.ventas set regimen_iva = null where id = $1', [x.ventaId]);
});

const rentabilidad = async () => {
  const reporte = await leerReporte('rentabilidad', x.propietario);
  const fila = reporte.filas.find((f) => f.ciclo === 'LOT-CIC')!;
  return { ingresos: fila.ingresos, costo: fila.costoVendido, aviso: reporte.notas.find((n) => n.startsWith('Falta')) };
};

/** El costo que Inventarios le puso a la salida del artículo que descargó la línea. */
const costoEnElKardex = async (lineaId: string, articuloId: string) => {
  const [fila] = await comoPropietario<{ costo: string }>(
    `select coalesce(sum(abs(m.costo_total)), 0)::text as costo from cuentas_por_cobrar.lineas_de_venta l
       join inventarios.movimientos m on m.documento_id = l.documento_de_inventario_id and m.vigente
      where l.id = $1 and m.articulo_id = $2`,
    [lineaId, articuloId],
  );
  return Number(fila!.costo);
};

describe('maíz vendido sin existencia y descargado después', () => {
  it('avisa lo que falta y, al descargarlo, entra una sola vez en la rentabilidad y en lo por facturar', async () => {
    const otro = await articuloALaVenta(e, 0);
    await ingresar(e, { articuloId: otro.articuloId, cantidad: 5, fecha: HOY_FIJO });
    const productoId = await crearProducto(e, { articuloId: x.maizId });
    const antes = await rentabilidad();
    const venta = ventaDelLote(e, { productoId, loteId: x.loteId, cantidad: 100 });
    venta.lineas.push({ productoId: otro.productoId, cantidad: '1' } as (typeof venta.lineas)[number]);
    venta.pagos = [{ medioId: e.medios.efectivo, monto: '1010.00' }];

    const vendida = await e.vendedor.post(VENTAS, venta);
    expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
    await comoPropietario('update cuentas_por_cobrar.ventas set regimen_iva = null where id = $1', [vendida.cuerpo.id]);
    const pendiente = await rentabilidad();
    const { lineaId } = await lineaPendiente(e, vendida.cuerpo.id);
    await ingresar(e, { articuloId: x.maizId, cantidad: 100, loteId: x.loteId, fecha: HOY_FIJO });
    const hecha = await descargar(e, [{ lineaId, lotes: [{ loteId: x.loteId, cantidad: '100' }] }]);
    const despues = await rentabilidad();
    const sinDocumento = await leerReporte('salidas-de-cosecha-sin-documento', x.propietario);
    const porFacturar = sinDocumento.secciones.find((s) => s.clave === 'ventas-de-control')!;

    expect(estados(vendida.cuerpo)).toEqual(['pendiente', 'hecha']);
    expect(pendiente).toMatchObject({ ingresos: antes.ingresos });
    expect(pendiente.aviso).toContain('Falta 1 venta por Q1,000.00');
    expect(hecha, JSON.stringify(hecha)).toMatchObject([{ descargada: true }]);
    expect(Number(despues.ingresos) - Number(antes.ingresos)).toBeCloseTo(1000, 2);
    const costoDeLaSalida = await costoEnElKardex(lineaId, x.maizId);
    expect(costoDeLaSalida).toBeGreaterThan(0);
    expect(Number(despues.costo) - Number(antes.costo)).toBeCloseTo(costoDeLaSalida, 2);
    expect(despues.aviso).toBeUndefined();
    expect(porFacturar.filas.filter((f) => f.total === '1010.00')).toHaveLength(1);
  });
});
