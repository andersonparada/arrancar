import { describe, expect, it } from 'vitest';
import { recalcularPorTramos, normalizarTramos, type TramoDeMetodo } from './tramos-de-metodo.js';
import type { MovimientoDeCosto } from './tipos.js';

const lb = (n: number): bigint => BigInt(n) * 10_000n;

function mov(m: Partial<MovimientoDeCosto> & Pick<MovimientoDeCosto, 'id' | 'tipo' | 'cantidad' | 'fecha'>) {
  return { valor: 0n, secuencia: 0, ...m } satisfies MovimientoDeCosto;
}

const e1 = mov({ id: 'e1', tipo: 'entrada', cantidad: lb(100), valor: 20_000n, fecha: '2026-01-01', secuencia: 1 });
const e2 = mov({ id: 'e2', tipo: 'entrada', cantidad: lb(50), valor: 11_500n, fecha: '2026-01-10', secuencia: 2 });
const salida = (id: string, cantidad: number, posicion: { fecha: string; secuencia: number }) =>
  mov({ id, tipo: 'salida', cantidad: lb(cantidad), ...posicion });

const PROMEDIO_Y_LUEGO_PEPS: TramoDeMetodo[] = [
  { desde: '2000-01-01', metodo: 'promedio_ponderado' },
  { desde: '2026-02-01', metodo: 'peps' },
];
const PEPS_Y_LUEGO_PROMEDIO: TramoDeMetodo[] = [
  { desde: '2000-01-01', metodo: 'peps' },
  { desde: '2026-02-01', metodo: 'promedio_ponderado' },
];

describe('normalizar tramos', () => {
  it('ordena por fecha y junta los vecinos del mismo método', () => {
    const tramos = normalizarTramos([
      { desde: '2027-01-01', metodo: 'peps' },
      { desde: '2000-01-01', metodo: 'promedio_ponderado' },
      { desde: '2026-01-01', metodo: 'promedio_ponderado' },
    ]);
    expect(tramos).toEqual([
      { desde: '2000-01-01', metodo: 'promedio_ponderado' },
      { desde: '2027-01-01', metodo: 'peps' },
    ]);
  });
});

describe('recorrer el kardex con un cambio de método (§3.3)', () => {
  it('de promedio a PEPS: la existencia pasa con su valor en una sola capa y las salidas nuevas consumen PEPS', () => {
    const e3 = mov({ id: 'e3', tipo: 'entrada', cantidad: lb(10), valor: 3_000n, fecha: '2026-02-05', secuencia: 4 });
    const { resultados, capas } = recalcularPorTramos(
      [
        e1,
        e2,
        salida('s1', 40, { fecha: '2026-01-20', secuencia: 3 }),
        e3,
        salida('s2', 115, { fecha: '2026-02-10', secuencia: 5 }),
      ],
      PROMEDIO_Y_LUEGO_PEPS,
    );
    const porId = new Map(resultados.map((r) => [r.id, r]));
    expect(porId.get('s1')).toMatchObject({ costo: 8_400n, saldoCantidad: lb(110), saldoValor: 23_100n });
    expect(porId.get('s2')).toMatchObject({ costo: 24_600n, saldoCantidad: lb(5), saldoValor: 1_500n });
    expect(capas).toEqual([
      expect.objectContaining({ id: 'e2', cantidadInicial: lb(110), cantidadRestante: 0n, valorRestante: 0n }),
      expect.objectContaining({ id: 'e3', cantidadRestante: lb(5), valorRestante: 1_500n }),
    ]);
    expect(porId.get('s2')!.consumos.map((c) => c.capaId)).toEqual(['e2', 'e3']);
  });

  it('de PEPS a promedio: el promedio es el valor de las capas entre su cantidad y las capas quedan en cero', () => {
    const { resultados, capas } = recalcularPorTramos(
      [
        e1,
        e2,
        salida('s1', 40, { fecha: '2026-01-20', secuencia: 3 }),
        salida('s2', 55, { fecha: '2026-02-10', secuencia: 4 }),
      ],
      PEPS_Y_LUEGO_PROMEDIO,
    );
    const porId = new Map(resultados.map((r) => [r.id, r]));
    expect(porId.get('s1')).toMatchObject({ costo: 8_000n, saldoValor: 23_500n });
    expect(porId.get('s2')).toMatchObject({ costo: 11_750n, saldoCantidad: lb(55), saldoValor: 11_750n });
    expect(capas!.map((c) => [c.id, c.cantidadRestante])).toEqual([
      ['e1', 0n],
      ['e2', 0n],
    ]);
  });

  it('un valor posterior sobre una entrada anterior al cambio va a la capa de apertura', () => {
    const ajuste = mov({
      id: 'v1',
      tipo: 'valor',
      cantidad: 0n,
      valor: 1_000n,
      fecha: '2026-02-02',
      secuencia: 4,
      capaId: 'e1',
    });
    const { resultados } = recalcularPorTramos(
      [e1, e2, ajuste, salida('s', 150, { fecha: '2026-02-03', secuencia: 5 })],
      PROMEDIO_Y_LUEGO_PEPS,
    );
    expect(resultados.find((r) => r.id === 's')).toMatchObject({ costo: 32_500n, saldoCantidad: 0n, saldoValor: 0n });
  });

  it('con un solo método no hay capas si es promedio y las hay si es PEPS', () => {
    const movimientos = [e1, e2, salida('s', 20, { fecha: '2026-01-20', secuencia: 3 })];
    expect(recalcularPorTramos(movimientos, [{ desde: '2000-01-01', metodo: 'promedio_ponderado' }]).capas).toBeNull();
    const peps = recalcularPorTramos(movimientos, [{ desde: '2000-01-01', metodo: 'peps' }]);
    expect(peps.capas).toHaveLength(2);
  });

  it('sin existencia al cambiar no hay capa de apertura', () => {
    const e3 = mov({ id: 'e3', tipo: 'entrada', cantidad: lb(10), valor: 3_000n, fecha: '2026-02-05', secuencia: 4 });
    const { capas } = recalcularPorTramos(
      [e1, salida('s', 100, { fecha: '2026-01-20', secuencia: 2 }), e3],
      PROMEDIO_Y_LUEGO_PEPS,
    );
    expect(capas!.map((c) => c.id)).toEqual(['e3']);
  });

  it('PEPS a promedio: un reparto posterior a una entrada anterior al cambio usa el factor de su capa', () => {
    const reparto = mov({
      id: 'r1',
      tipo: 'valor',
      cantidad: 0n,
      fecha: '2026-02-03',
      secuencia: 5,
      reparto: { entradaId: 'e1', parte: 1_000n },
    });
    const movimientos = [e1, e2, salida('s1', 40, { fecha: '2026-01-20', secuencia: 3 }), reparto];
    const { resultados } = recalcularPorTramos(movimientos, PEPS_Y_LUEGO_PROMEDIO);
    const r = resultados.find((x) => x.id === 'r1')!;
    // e1 conserva 60 de 100 lb: absorbe 600 de los 1,000 y el resto va a resultados.
    expect(r.costo).toBe(600n);
    expect(r.aResultados).toBe(400n);
  });

  it('promedio, PEPS y promedio: un reparto a una entrada anterior a la apertura no pierde su factor', () => {
    const tramos: TramoDeMetodo[] = [
      { desde: '2000-01-01', metodo: 'promedio_ponderado' },
      { desde: '2026-02-01', metodo: 'peps' },
      { desde: '2026-03-01', metodo: 'promedio_ponderado' },
    ];
    const reparto = mov({
      id: 'r1',
      tipo: 'valor',
      cantidad: 0n,
      fecha: '2026-03-05',
      secuencia: 9,
      reparto: { entradaId: 'e1', parte: 1_000n },
    });
    const movimientos = [e1, e2, salida('s1', 50, { fecha: '2026-02-10', secuencia: 5 }), reparto];
    expect(() => recalcularPorTramos(movimientos, tramos)).not.toThrow();
  });

  it('promedio a PEPS: un flete posterior al cambio conserva el factor que la entrada ya traía del promedio', () => {
    const tramos: TramoDeMetodo[] = [
      { desde: '2000-01-01', metodo: 'promedio_ponderado' },
      { desde: '2027-01-01', metodo: 'peps' },
    ];
    const entrada = mov({
      id: 'e',
      tipo: 'entrada',
      cantidad: lb(100),
      valor: 20_000n,
      fecha: '2026-06-01',
      secuencia: 1,
    });
    const flete = mov({
      id: 'f',
      tipo: 'valor',
      cantidad: 0n,
      fecha: '2027-01-15',
      secuencia: 3,
      reparto: { entradaId: 'e', parte: 3_000n },
    });
    const movimientos = [entrada, salida('s', 90, { fecha: '2026-07-01', secuencia: 2 }), flete];
    const { resultados } = recalcularPorTramos(movimientos, tramos);
    const r = resultados.find((x) => x.id === 'f')!;
    // Quedan 10 de 100 lb (f = 0,1): absorbe Q3.00 y Q27.00 van a resultados.
    expect(r.costo).toBe(300n);
    expect(r.aResultados).toBe(2_700n);
    const promedio = recalcularPorTramos(movimientos, [{ desde: '2000-01-01', metodo: 'promedio_ponderado' }]);
    expect(promedio.resultados.find((x) => x.id === 'f')!.costo).toBe(300n);
  });
});
