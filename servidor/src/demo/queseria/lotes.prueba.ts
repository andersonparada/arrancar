import { describe, expect, it } from 'vitest';
import { lotesPorVencer } from './lotes.js';

const lote = (id: string, fechaDeVencimiento: string, disponible: string) => ({ id, fechaDeVencimiento, disponible });

describe('los lotes de una venta de la quesería', () => {
  it('salen primero los que vencen primero, hasta completar', () => {
    const lotes = [lote('b', '2026-12-20', '28.0000'), lote('a', '2026-12-18', '14.5000')];
    expect(lotesPorVencer(lotes, 20)).toEqual([
      { loteId: 'a', cantidad: '14.5' },
      { loteId: 'b', cantidad: '5.5' },
    ]);
    expect(lotesPorVencer(lotes, 3)).toEqual([{ loteId: 'a', cantidad: '3' }]);
  });
});
