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

/** Q por unidad en millonésimas, para el costo de la devolución. */
const unidad = (quetzales: number): bigint => BigInt(quetzales) * 1_000_000n;
const valorDeUnidades = (cantidad: number, quetzales: number): bigint => BigInt(cantidad * quetzales * 100);

/** Un vale de `cantidad` a `precio`, el día y la posición dados. */
function vale(id: string, cantidad: number, { precio, dia }: { precio: number; dia: number }) {
  const valor = valorDeUnidades(cantidad, precio);
  return mov({ id, tipo: 'entrada', cantidad: lb(cantidad), valor, fecha: `2026-01-0${dia}`, secuencia: dia });
}

const devolver = (entradaId: string, cantidad: number, { precio, dia }: { precio: number; dia: number }) =>
  mov({
    ...{ id: 'd', tipo: 'salida', cantidad: lb(cantidad), fecha: `2026-01-${String(dia).padStart(2, '0')}` },
    secuencia: 5,
    devolucion: { entradaId, costoUnitario: unidad(precio), sinFactura: { quedaban: lb(20) } },
  });

const repartoDe = (entradaId: string, parte: bigint, dia = 10) =>
  mov({
    ...{ id: `v${entradaId}`, tipo: 'valor', fecha: `2026-01-${String(dia).padStart(2, '0')}` },
    secuencia: entradaId === 'A' ? 6 : 7,
    reparto: { entradaId, parte },
  });

const DOS_VALES = [
  ['se factura más caro', { estimado: 250, partes: [10_000n, 7_500n], saldo: 892_500n }],
  ['se factura más barato', { estimado: 280, partes: [-60_000n, -45_000n], saldo: 875_000n }],
] as const;

describe.each(METODOS)('dos vales, una devolución del segundo y una factura (%s)', (_metodo, recorrer) => {
  describe.each(DOS_VALES)('cuando %s y todo sigue en bodega', (_caso, { estimado, partes, saldo }) => {
    it.each([5, 10])('entra completo a la bodega con la devolución del día %i', (dia) => {
      const resultados = recorrer([
        vale('A', 20, { precio: estimado, dia: 1 }),
        vale('B', 20, { precio: estimado, dia: 2 }),
        devolver('B', 5, { precio: estimado, dia }),
        repartoDe('A', partes[0]),
        repartoDe('B', partes[1]),
      ]);

      expect(resultados.filter((r) => r.id.startsWith('v')).map((r) => r.aResultados)).toEqual([0n, 0n]);
      expect(resultados.at(-1)!.saldoValor).toBe(saldo);
    });
  });
});

const CONSUMIDO = [
  ['se factura más barato', { estimado: 280, parte: -105_000n, absorbido: -15_000n, saldo: 125_000n }],
  ['se factura más caro', { estimado: 250, parte: 17_500n, absorbido: 2_500n, saldo: 125_000n + 2_500n }],
] as const;

const FECHAS = [
  ['devuelta el mismo día de la liga', { devuelta: 10, ligada: 10 }],
  ['devuelta un día antes', { devuelta: 9, ligada: 10 }],
  ['ya anotada y la liga con fecha anterior', { devuelta: 10, ligada: 9 }],
] as const;

describe.each(METODOS)('con 30 de 40 consumidos, se devuelven 5 y se liga lo que queda (%s)', (_metodo, recorrer) => {
  describe.each(CONSUMIDO)('cuando %s', (_caso, { estimado, parte, absorbido, saldo }) => {
    it.each(FECHAS)('da lo mismo %s', (_fechas, { devuelta, ligada }) => {
      const resultados = recorrer([
        vale('A', 40, { precio: estimado, dia: 1 }),
        mov({ id: 's', tipo: 'salida', cantidad: lb(30), fecha: '2026-01-03', secuencia: 3 }),
        {
          ...devolver('A', 5, { precio: estimado, dia: devuelta }),
          devolucion: { entradaId: 'A', costoUnitario: unidad(estimado), sinFactura: { quedaban: lb(40) } },
        },
        repartoDe('A', parte, ligada),
      ]);
      const reparto = resultados.find((r) => r.id === 'vA')!;

      expect(reparto).toMatchObject({ costo: absorbido, aResultados: parte - absorbido });
      expect(reparto.porSalida).toEqual([{ salidaId: 's', monto: parte - absorbido }]);
      expect(resultados.at(-1)!.saldoValor).toBe(saldo);
    });
  });
});

describe.each(METODOS)('una devolución que no cabe en lo que queda de su vale (%s)', (_metodo, recorrer) => {
  const repartos = (devuelta: number) =>
    recorrer([
      vale('A', 20, { precio: 250, dia: 1 }),
      vale('B', 20, { precio: 250, dia: 2 }),
      mov({ id: 's', tipo: 'salida', cantidad: lb(30), fecha: '2026-01-03', secuencia: 3 }),
      devolver('B', 8, { precio: 250, dia: devuelta }),
      repartoDe('A', 10_000n),
      repartoDe('B', 6_000n),
    ])
      .filter((r) => r.id.startsWith('v'))
      .map(({ costo, aResultados, porSalida }) => ({ costo, aResultados, porSalida }));

  it('reparte igual si se devuelve el día de la liga o antes', () => {
    expect(repartos(10)).toEqual(repartos(9));
  });
});
