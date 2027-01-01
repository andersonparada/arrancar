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

function buscar(halladas: VentaHallada[], ocultas: string[] = []) {
  const ligas = {
    porLigar: async () => halladas,
    visibles: async (ids: readonly string[]) => new Set(ids.filter((id) => !ocultas.includes(id))),
  } as unknown as RepositorioDeLigas;
  const caso = new BuscarVentasPorLigar({ guardia, ligas, plazo: { dias: async () => 31 } });
  const pedido = { clienteId: 'cliente', totalCentavos: null, fecha: '2026-03-31', conLoDelDia: false };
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
