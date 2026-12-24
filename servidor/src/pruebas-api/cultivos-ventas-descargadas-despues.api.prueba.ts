/** VCJ-6, punto 2: lo vendido antes de registrar la cosecha entra en los reportes cuando se descarga. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { descargar, lineaPendiente, ventaDelLote } from './soporte/escenario-de-lotes-a-la-venta.js';
import { crearParcelaSembrable, cuerpoDeCiclo, RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  leerReporte,
  PERIODO_DE_REPORTES,
  RUTA_DE_REPORTES,
  type ReporteLeido,
} from './soporte/escenario-de-reportes-de-cultivos.js';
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

/** El aviso de ventas por descargar de la rentabilidad filtrada por un ciclo. */
const avisoDelCiclo = async (cicloId: string) => {
  const respuesta = await x.propietario.get(
    `${RUTA_DE_REPORTES}/rentabilidad?${PERIODO_DE_REPORTES}&cicloId=${cicloId}`,
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo as ReporteLeido).notas.find((n) => n.startsWith('Falta'));
};

/** Otro ciclo de maíz en una parcela aparte, sin ninguna cosecha. */
const cicloSinCosecha = async () => {
  const parcelaId = await crearParcelaSembrable(x.siembras, { codigo: 'PL-3', uso: 'cultivo_anual' });
  const ciclo = await x.propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(x.siembras, parcelaId, { codigo: 'OTR-CIC' }));
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  return ciclo.cuerpo.id as string;
};

const quitarElLote = (ventaId: string) =>
  comoPropietario(
    `delete from cuentas_por_cobrar.lotes_de_linea_de_venta t using cuentas_por_cobrar.lineas_de_venta l
      where l.id = t.linea_id and l.venta_id = $1`,
    [ventaId],
  );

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

  it('con el filtro de ciclo no avisa la venta pendiente de otro, ni por lote ni por artículo', async () => {
    const otroCiclo = await cicloSinCosecha();
    const productoId = await crearProducto(e, { articuloId: x.maizId });
    const vender = async () => {
      const venta = ventaDelLote(e, { productoId, loteId: x.loteId, cantidad: 500 });
      const vendida = await e.vendedor.post(VENTAS, venta);
      expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
      expect(estados(vendida.cuerpo)).toEqual(['pendiente']);
      return vendida.cuerpo.id as string;
    };

    await vender();
    // La segunda se queda sin lote guardado: el reporte la reconoce solo por el artículo.
    await quitarElLote(await vender());

    expect(await avisoDelCiclo(x.cicloId)).toContain('Faltan 2 ventas por Q10,000.00');
    expect(await avisoDelCiclo(otroCiclo)).toBeUndefined();
  });
});
