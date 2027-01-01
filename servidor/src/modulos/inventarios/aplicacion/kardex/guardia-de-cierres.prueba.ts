import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { fechasQueCambian, guardiaDeCierres } from './guardia-de-cierres.js';

const operador = {} as Operador;

/** Con `inventario` cerrado hasta ese mes y los meses de `contables` cerrados en Contabilidad. */
function guardia(cerrados: { inventario?: string; contables?: string[]; definitivo?: boolean }, otra?: string) {
  const { inventario = '', contables = [], definitivo = false } = cerrados;
  return guardiaDeCierres(
    {
      cierres: { estaCerrado: async (periodo: string) => periodo <= inventario } as never,
      periodosContables: {
        estadoDe: async (_: Operador, fecha: string) => ({
          abierta: !contables.includes(fecha.slice(0, 7)),
          definitiva: definitivo,
        }),
      } as never,
    },
    otra,
  )(operador);
}

describe('la guardia de los meses cerrados', () => {
  it('deja cambiar lo de los meses abiertos', async () => {
    await expect(guardia({ inventario: '2026-01-01' })(['2026-02-05', '2026-03-01'])).resolves.toBeUndefined();
    await expect(guardia({ inventario: '2026-01-01' })([])).resolves.toBeUndefined();
  });

  it.each([
    [{ inventario: '2026-02-01' }, 'Febrero ya está cerrado en el inventario', 'Pida que lo reabran y repita.'],
    [{ contables: ['2026-02'] }, 'Febrero ya está cerrado en Contabilidad', 'Pida al contador que lo reabra y repita.'],
    [
      { inventario: '2026-02-01', contables: ['2026-02'] },
      'Febrero ya está cerrado en el inventario y en Contabilidad',
      'Pida que lo reabran en los dos y repita.',
    ],
    [{ contables: ['2026-02'], definitivo: true }, 'Febrero está cerrado en definitivo', 'consulte a su contador.'],
  ])('rechaza y dice qué hacer: %o', async (cerrados, donde, salida) => {
    const revision = guardia(cerrados)(['2026-03-02', '2026-02-20']);

    await expect(revision).rejects.toMatchObject({ codigo: 'mes_cerrado' });
    await expect(revision).rejects.toThrow(donde);
    await expect(revision).rejects.toThrow(salida);
  });

  it('suma la otra salida que le dieron', async () => {
    const revision = guardia({ inventario: '2026-02-01' }, 'Anótelo de nuevo.')(['2026-02-20']);

    await expect(revision).rejects.toThrow(/repita\. Anótelo de nuevo\.$/);
  });

  it('no mira lo que la orden acaba de agregar', () => {
    const guardados = [
      { id: 'a', fecha: '2026-02-01' },
      { id: 'b', fecha: '2026-03-01' },
    ] as never;

    expect(fechasQueCambian(guardados, [{ id: 'a' }, { id: 'b' }] as never, new Set(['b']))).toEqual(['2026-02-01']);
  });
});
