import { describe, expect, it } from 'vitest';
import { verificarCantidadesPorClave } from './cantidades-por-clave.js';
import { cambiosDelRecorrido, saldoDelRecorrido } from './cambios-del-recorrido.js';
import {
  aMovimientoDeCantidad,
  aMovimientosDeCosto,
  esDevolucion,
  esDevolucionDeVenta,
  type MovimientoDelKardex,
} from './movimientos-del-kardex.js';
import { ordenarKardex } from './orden.js';
import { recalcularPorTramos } from './tramos-de-metodo.js';
import type { MetodoDeCosteo } from './tipos.js';

const LB = 10_000n;

const base = {
  documentoId: 'd',
  articuloId: 'a',
  bodegaId: 'b1',
  loteId: null,
  montoAResultados: 0n,
  costoUnitario: 0n,
  saldoCantidad: 0n,
  saldoValor: 0n,
} as const;

interface Datos {
  id: string;
  fecha: string;
  secuencia: number;
  libras: bigint;
  /** Centavos de una entrada comprada. */
  costo?: bigint;
  /** La salida que devuelve una devolución de venta. */
  devuelve?: string;
}

const compra = ({ id, fecha, secuencia, libras, costo = 0n }: Datos): MovimientoDelKardex => ({
  ...base,
  id,
  fecha,
  secuencia,
  tipo: 'entrada',
  cantidad: libras * LB,
  costoTotal: costo,
  costoDelMetodo: false,
});

const venta = (datos: Datos): MovimientoDelKardex => ({
  ...compra({ ...datos, libras: -datos.libras }),
  tipo: 'salida',
  costoDelMetodo: true,
});

/** La entrada de una devolución de venta: costo provisional en cero, el método lo calcula. */
const devolucion = (datos: Datos): MovimientoDelKardex => ({
  ...compra(datos),
  costoDelMetodo: true,
  movimientoDeOrigenId: datos.devuelve,
});

function recorrer(guardados: readonly MovimientoDelKardex[], metodo: MetodoDeCosteo) {
  const { resultados } = recalcularPorTramos(aMovimientosDeCosto(guardados), [{ desde: '0000-01-01', metodo }]);
  return resultados;
}

const resultadoDe = (resultados: ReturnType<typeof recorrer>, id: string) => resultados.find((r) => r.id === id)!;

describe.each<MetodoDeCosteo>(['promedio_ponderado', 'peps'])('devolución de venta con %s (A-15, CV-7)', (metodo) => {
  const e1 = compra({ id: 'e1', fecha: '2026-01-01', secuencia: 1, libras: 100n, costo: 20_000n }); // Q2.00 la libra
  const v1 = venta({ id: 'v1', fecha: '2026-01-10', secuencia: 2, libras: 40n });
  const d1 = devolucion({ id: 'd1', fecha: '2026-01-12', secuencia: 3, libras: 40n, devuelve: 'v1' });

  it('entra al costo que tuvo su salida y el saldo queda como si la venta no hubiera salido', () => {
    const resultados = recorrer([e1, v1, d1], metodo);

    expect(resultadoDe(resultados, 'v1').costo).toBe(8_000n);
    expect(resultadoDe(resultados, 'd1').costo).toBe(8_000n);
    expect(resultadoDe(resultados, 'd1')).toMatchObject({ saldoCantidad: 100n * LB, saldoValor: 20_000n });
  });

  it('venta, compra con fecha anterior y devolución: sigue el costo recalculado de la venta', () => {
    const anterior = compra({ id: 'e0', fecha: '2026-01-02', secuencia: 4, libras: 100n, costo: 40_000n }); // Q4.00
    const resultados = recorrer([e1, anterior, v1, d1], metodo);

    const costoDeLaVenta = resultadoDe(resultados, 'v1').costo;
    expect(costoDeLaVenta).toBe(metodo === 'peps' ? 8_000n : 12_000n);
    expect(resultadoDe(resultados, 'd1').costo).toBe(costoDeLaVenta);
    expect(resultadoDe(resultados, 'd1')).toMatchObject({ saldoCantidad: 200n * LB, saldoValor: 60_000n });
  });

  it('una devolución parcial toma su parte proporcional del costo de la salida', () => {
    const parcial = devolucion({ id: 'd1', fecha: '2026-01-12', secuencia: 3, libras: 10n, devuelve: 'v1' });

    const resultados = recorrer([e1, v1, parcial], metodo);

    expect(resultadoDe(resultados, 'd1').costo).toBe(2_000n);
  });

  it('el recálculo guarda el costo de la devolución, con su unitario, y solo lo que cambió', () => {
    const resultados = recorrer([e1, v1, d1], metodo);

    const cambios = cambiosDelRecorrido([e1, v1, d1], resultados);

    expect(cambios.find((c) => c.id === 'd1')).toMatchObject({ costoTotal: 8_000n, costoUnitario: 2_000_000n });
    expect(cambios.find((c) => c.id === 'e1')).toMatchObject({ costoTotal: 20_000n });
    expect(saldoDelRecorrido(resultados)).toMatchObject({ cantidad: 100n * LB, valor: 20_000n });
  });

  it('el mismo día, la devolución va después de la venta aunque sea una entrada', () => {
    const delMismoDia = devolucion({ id: 'd1', fecha: '2026-01-10', secuencia: 3, libras: 40n, devuelve: 'v1' });
    const movimientos = aMovimientosDeCosto([e1, v1, delMismoDia]);

    expect(ordenarKardex(movimientos).map((m) => m.id)).toEqual(['e1', 'v1', 'd1']);
    expect(resultadoDe(recorrer([e1, v1, delMismoDia], metodo), 'd1').costo).toBe(8_000n);
  });
});

describe('qué es una devolución de venta para el motor', () => {
  it('es la entrada con origen cuyo costo calcula el método; el motor no la toma como devolución a proveedor', () => {
    const d1 = devolucion({ id: 'd1', fecha: '2026-01-12', secuencia: 3, libras: 4n, devuelve: 'v1' });

    expect(esDevolucionDeVenta(d1)).toBe(true);
    expect(esDevolucion(d1)).toBe(false);
    expect(aMovimientosDeCosto([d1])[0]).toMatchObject({ tipo: 'entrada', devolucionDeVenta: { salidaId: 'v1' } });
    expect(aMovimientosDeCosto([d1])[0]!.devolucion).toBeUndefined();
  });

  it('la devolución a proveedor (salida con origen) y la entrada con origen que no es de venta no cambian', () => {
    const aProveedor: MovimientoDelKardex = {
      ...venta({ id: 'p1', fecha: '2026-01-12', secuencia: 3, libras: 4n }),
      costoDelMetodo: false,
      movimientoDeOrigenId: 'e1',
    };
    const correccion: MovimientoDelKardex = {
      ...devolucion({ id: 'c1', fecha: '2026-01-12', secuencia: 4, libras: 4n }),
      costoDelMetodo: false,
    };

    expect(esDevolucionDeVenta(aProveedor)).toBe(false);
    expect(esDevolucionDeVenta(correccion)).toBe(false);
    expect(esDevolucion(aProveedor)).toBe(true);
  });

  it('las cantidades por bodega también ponen la devolución después de la venta del mismo día', () => {
    const e1 = compra({ id: 'e1', fecha: '2026-01-01', secuencia: 1, libras: 10n, costo: 1_000n });
    const v1 = venta({ id: 'v1', fecha: '2026-01-10', secuencia: 2, libras: 10n });
    const d1 = devolucion({ id: 'd1', fecha: '2026-01-10', secuencia: 3, libras: 10n, devuelve: 'v1' });
    const v2 = venta({ id: 'v2', fecha: '2026-01-10', secuencia: 4, libras: 10n });

    const cantidades = [e1, v1, d1, v2].map(aMovimientoDeCantidad);

    expect(ordenarKardex(cantidades).map((m) => m.id)).toEqual(['e1', 'v1', 'd1', 'v2']);
    expect(() => verificarCantidadesPorClave(cantidades)).not.toThrow();
  });
});
