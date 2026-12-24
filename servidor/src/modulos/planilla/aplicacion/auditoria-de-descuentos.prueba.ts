import { describe, expect, it } from 'vitest';
import type { Auditoria, EntradaDeAuditoria } from '../../core/compartido/aplicacion/auditoria.js';
import { AuditoriaDeDescuentos } from './auditoria-de-descuentos.js';

async function loQueSeGuarda(anterior: unknown): Promise<unknown> {
  const entradas: EntradaDeAuditoria[] = [];
  const rastro: Auditoria = { registrar: (entrada) => Promise.resolve(void entradas.push(entrada)) };
  await new AuditoriaDeDescuentos(rastro).registrar({
    recurso: 'planilla.autorizaciones-de-embargos',
    registroId: 'a',
    accion: 'autorizar',
    anterior,
  });
  return entradas[0]!.anterior;
}

describe('la cuenta de entrega en la auditoría', () => {
  it('se enmascara en la orden, en lo pedido y suelta', async () => {
    const guardado = await loQueSeGuarda({
      orden: { cuentaDeEntrega: '1234567890' },
      cambio: { anterior: { cuenta_de_entrega: '1111222233' }, nuevo: { cuenta_de_entrega: '4444555566' } },
      cuenta_de_entrega: null,
    });

    expect(guardado).toEqual({
      orden: { cuentaDeEntrega: '••••7890' },
      cambio: { anterior: { cuenta_de_entrega: '••••2233' }, nuevo: { cuenta_de_entrega: '••••5566' } },
      cuenta_de_entrega: null,
    });
  });

  it('lo demás queda como estaba, también las fechas', async () => {
    const anterior = { monto: '10.00', en: new Date('2026-01-01'), lista: [1, 'dos'] };

    expect(await loQueSeGuarda(anterior)).toEqual(anterior);
    expect(await loQueSeGuarda(null)).toBeNull();
  });
});
