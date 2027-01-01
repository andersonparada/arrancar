import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeLigas, VentaHallada } from '../../puertos/puertos-de-ligas.js';
import { BuscarVentasPorLigar, MAXIMO_PARA_ELEGIR } from './buscar-ventas-por-ligar.js';

const guardia = {
  ejecutar: (_contexto: unknown, _requisito: unknown, trabajo: () => unknown) => trabajo(),
} as unknown as GuardiaDeFunciones;

const venta = (ventaId: string, cambios: Partial<VentaHallada> = {}): VentaHallada => ({
  ...{ ventaId, numero: ventaId, fecha: '2026-03-10', totalCentavos: 11200 },
  ...{ condicion: 'contado', motivo: null, delCliente: false },
  ...cambios,
});

function buscar(halladas: VentaHallada[], ocultas: string[] = [], cambios: Record<string, unknown> = {}) {
  const ligas = {
    porLigar: async () => halladas,
    visibles: async (ids: readonly string[]) => new Set(ids.filter((id) => !ocultas.includes(id))),
    delDia: async () =>
      ['uno', 'dos', 'ajena'].map((ventaId) => {
        const visible = !ocultas.includes(ventaId);
        return {
          ...{ ventaId: visible ? ventaId : null, numero: visible ? ventaId : null },
          ...{ cajaId: visible ? 'caja' : null, caja: visible ? 'Caja 1' : null, localidadId: null },
          ...{ totalCentavos: 10_000, entra: true, marcada: true, visible },
        };
      }),
  } as unknown as RepositorioDeLigas;
  const limite = { vigencias: async () => 50 };
  const caso = new BuscarVentasPorLigar({ guardia, ligas, limite, plazo: { dias: async () => 31 } });
  const base = { clienteId: 'cliente', totalCentavos: null, fecha: '2026-03-31', diaDeLasVentas: null };
  const pedido = { ...base, ...cambios };
  return caso.ejecutar({} as Operador, pedido);
}

describe('ventas por ligar para elegirlas', () => {
  it('cuenta como del cliente solo las suyas que se pueden ligar, no las de mostrador', async () => {
    const resultado = await buscar(
      [
        venta('suya', { delCliente: true }),
        venta('de-otra-caja', { delCliente: true }),
        venta('devuelta', { delCliente: true, motivo: 'con_devolucion' }),
        venta('mostrador'),
      ],
      ['de-otra-caja'],
    );

    expect(resultado).toMatchObject({ delCliente: 2, enOtraCaja: 1, mas: 0 });
    expect(resultado.ventas.map(({ ventaId }) => ventaId)).toEqual(['suya', 'devuelta', 'mostrador']);
    expect(resultado.ventas[0]).not.toHaveProperty('delCliente');
  });

  it('pone un tope a la lista y dice cuántas no caben', async () => {
    const muchas = Array.from({ length: MAXIMO_PARA_ELEGIR + 7 }, (_, i) => venta(`v${i}`));

    const resultado = await buscar(muchas);

    expect(resultado.ventas).toHaveLength(MAXIMO_PARA_ELEGIR);
    expect(resultado).toMatchObject({ mas: 7, delCliente: 0 });
  });
});

describe('la pregunta automática a quien no tiene la caja', () => {
  const conTotal = { totalCentavos: 11200 };

  it('de una venta ajena no dice la condición ni el motivo', async () => {
    const halladas = [venta('propia'), venta('ajena'), venta('castigada', { motivo: 'con_castigo' })];

    const { ventas } = await buscar(halladas, ['ajena', 'castigada'], conTotal);

    expect(ventas.map(({ condicion, motivo }) => [condicion, motivo])).toEqual([
      ['contado', null],
      [null, null],
      [null, 'otra_caja'],
    ]);
  });

  it.each([
    { caso: 've todas las del día', ocultas: [], totalCentavos: 11200, esperado: 30_000 },
    { caso: 'no las ve todas', ocultas: ['ajena'], totalCentavos: 11200, esperado: null },
    {
      caso: 'no las ve todas, pero factura justo su suma',
      ocultas: ['ajena'],
      totalCentavos: 30_000,
      esperado: 30_000,
    },
  ])('el monto del día, si $caso', async ({ ocultas, totalCentavos, esperado }) => {
    const { delDia } = await buscar([], ocultas, { totalCentavos, diaDeLasVentas: '2026-03-31' });

    expect(delDia).toMatchObject({ cuantas: 3, totalCentavos: esperado, deOtraCaja: ocultas.length });
  });
});

describe('facturar después del día de las ventas', () => {
  const fila = (localidadId: string | null) => ({
    ...{ ventaId: 'v', numero: 'v', cajaId: 'caja', caja: 'Caja 1', localidadId },
    ...{ totalCentavos: 1000, entra: true, marcada: true, visible: true },
  });

  async function preguntar(porDia: Record<string, ReturnType<typeof fila>[]>, cambios: Record<string, unknown> = {}) {
    const pedidos: unknown[] = [];
    const ligas = {
      porLigar: async () => [],
      visibles: async () => new Set<string>(),
      delDia: async (dia: string) => porDia[dia] ?? [],
      diasPorFacturar: async (filtro: unknown) => {
        pedidos.push(filtro);
        return Object.keys(porDia).sort().reverse();
      },
    } as unknown as RepositorioDeLigas;
    const limite = { vigencias: async () => 50 };
    const caso = new BuscarVentasPorLigar({ guardia, ligas, limite, plazo: { dias: async () => null } });
    const base = { clienteId: null, totalCentavos: 1000, fecha: '2026-03-31', diaDeLasVentas: '2026-03-31' };
    const { delDia } = await caso.ejecutar({} as Operador, { ...base, ...cambios });
    return { delDia, pedidos };
  }

  it('pregunta por el último día anterior con ventas; sin plazo, hasta un año atrás', async () => {
    const { delDia, pedidos } = await preguntar({ '2026-03-28': [fila(null)], '2026-03-29': [fila(null)] });

    expect(delDia).toMatchObject({ dia: '2026-03-29', cuantas: 1 });
    expect(pedidos).toEqual([{ antesDe: '2026-03-31', dias: 366, limiteCentavos: 5000 }]);
  });

  it('salta el día cuyas ventas son de otro establecimiento', async () => {
    const porDia = { '2026-03-28': [fila('aqui')], '2026-03-30': [fila('alla')], '2026-03-31': [] };
    const otraAqui = { ...fila('aqui'), entra: false };

    const { delDia } = await preguntar({ ...porDia, '2026-03-30': [fila('alla'), otraAqui] }, { localidadId: 'aqui' });

    expect(delDia).toMatchObject({ dia: '2026-03-28' });
  });

  type PorDia = Record<string, ReturnType<typeof fila>[]>;

  it.each<{ caso: string; porDia: PorDia; cambios: Record<string, unknown> }>([
    { caso: 'el día de la factura tiene ventas', porDia: { '2026-03-31': [fila(null)] }, cambios: {} },
    { caso: 'se pide la lista de ese día', porDia: {}, cambios: { totalCentavos: null, conLista: true } },
  ])('no busca atrás si $caso', async ({ porDia, cambios }) => {
    const { delDia, pedidos } = await preguntar(porDia, cambios);

    expect(delDia).toMatchObject({ dia: '2026-03-31' });
    expect(pedidos).toEqual([]);
  });
});
