import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { QuienAproboNoPaga } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirQuienAproboNoPaga } from './doble-control.js';

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';
const operador = { usuarioId: 'usuario-1' } as Operador;
const recibo = (planillaId: string) => ({ planillaId }) as ReciboPorPagar;

/** Un repositorio de planillas que solo sabe quién aprobó cada una. */
const planillas = (aprobadas: Record<string, string>) =>
  ({
    buscar: async (id: string) => ({ instantanea: () => ({ aprobadaPor: aprobadas[id] ?? null }) }),
  }) as never;

describe('quien aprobó no paga', () => {
  it('rechaza a quien aprobó una de las planillas cuando Bancos aplicaría su aprobación', async () => {
    const dependencias = { planillas: planillas({ [P1]: 'otro', [P2]: 'usuario-1' }) };

    const intento = exigirQuienAproboNoPaga(dependencias, {
      operador,
      recibos: [recibo(P1), recibo(P2)],
      decision: { aplica: true, aprobadores: 1 },
    });

    await expect(intento).rejects.toBeInstanceOf(QuienAproboNoPaga);
  });

  it('deja pagar a quien aprobó si Bancos no pediría aprobación', async () => {
    const dependencias = { planillas: planillas({ [P1]: 'usuario-1' }) };

    await expect(
      exigirQuienAproboNoPaga(dependencias, {
        operador,
        recibos: [recibo(P1)],
        decision: { aplica: false, aprobadores: 0 },
      }),
    ).resolves.toBeUndefined();
  });

  it('deja pagar a quien no aprobó ninguna', async () => {
    const dependencias = { planillas: planillas({ [P1]: 'otro' }) };

    await expect(
      exigirQuienAproboNoPaga(dependencias, {
        operador,
        recibos: [recibo(P1)],
        decision: { aplica: true, aprobadores: 2 },
      }),
    ).resolves.toBeUndefined();
  });
});
