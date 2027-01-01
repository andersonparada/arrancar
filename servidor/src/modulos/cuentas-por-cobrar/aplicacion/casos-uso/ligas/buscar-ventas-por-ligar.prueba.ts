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
