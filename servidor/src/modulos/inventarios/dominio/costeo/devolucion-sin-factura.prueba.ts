import { describe, expect, it } from 'vitest';
import { recalcularPeps } from './peps.js';
import { recalcularPromedio } from './promedio.js';
import type { MovimientoDeCosto, ResultadoDeMovimiento } from './tipos.js';

const lb = (n: number): bigint => BigInt(n) * 10_000n;

function mov(m: Partial<MovimientoDeCosto> & Pick<MovimientoDeCosto, 'id' | 'tipo'>): MovimientoDeCosto {
  return { cantidad: 0n, valor: 0n, fecha: '2026-01-01', secuencia: 0, ...m };
}

const entrada = mov({ id: 'A', tipo: 'entrada', cantidad: lb(40), valor: 1_000_000n, secuencia: 1 });
const salida = mov({ id: 's', tipo: 'salida', cantidad: lb(10), fecha: '2026-01-03', secuencia: 2 });
/** Se devuelven 5 antes de la factura, al costo de su entrada (Q250.00 cada una). */
const devolucion = mov({
  ...{ id: 'd', tipo: 'salida', cantidad: lb(5), fecha: '2026-01-05', secuencia: 3 },
  devolucion: { entradaId: 'A', costoUnitario: 250_000_000n, sinFactura: { quedaban: lb(40) } },
});
const ajuste = mov({
  ...{ id: 'v', tipo: 'valor', fecha: '2026-01-10', secuencia: 4 },
  reparto: { entradaId: 'A', parte: 17_500n },
});

const METODOS = [
  ['promedio ponderado', (m: MovimientoDeCosto[]) => recalcularPromedio(m).resultados],
  ['PEPS', (m: MovimientoDeCosto[]) => recalcularPeps(m).resultados],
] as const;

const delAjuste = (resultados: readonly ResultadoDeMovimiento[]) => resultados.find((r) => r.id === 'v')!;

describe.each(METODOS)('lo devuelto antes de la factura no absorbe su ajuste (%s)', (_metodo, recorrer) => {
  it('con todo lo demás en bodega, el ajuste entra completo', () => {
    const r = delAjuste(recorrer([entrada, devolucion, ajuste]));

    expect(r).toMatchObject({ costo: 17_500n, aResultados: 0n, saldoValor: 892_500n });
    expect(r.porSalida).toEqual([]);
  });

  it('con 10 salidas, se reparte entre las 35 que sí se compran', () => {
    const r = delAjuste(recorrer([entrada, salida, devolucion, ajuste]));

    expect(r).toMatchObject({ costo: 12_500n, aResultados: 5_000n });
    expect(r.porSalida).toEqual([{ salidaId: 's', monto: 5_000n }]);
  });
});
