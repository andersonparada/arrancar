import { describe, expect, it } from 'vitest';
import { cruzarConLaSat, type PorConfirmar } from './aceptacion.js';

const ahora = new Date('2026-03-20T12:00:00Z');
const una = (cambios: Partial<PorConfirmar> = {}): PorConfirmar => ({
  solicitudId: 's1',
  autorizacion: 'AAAA-1',
  serie: 'A',
  numero: '10',
  emitidoEn: new Date('2026-03-19T12:00:00Z'),
  ...cambios,
});
const vista = { autorizacion: 'aaaa-1', serie: 'A', numero: '10', estado: 'vigente' as const };
const cruzar = (lista: PorConfirmar[], vistas = [vista]) => cruzarConLaSat(lista, vistas, { ahora, dias: 6 });

describe('cruce con la SAT', () => {
  it('acepta la que está vigente con la misma serie y número', () => {
    expect(cruzar([una()]).aceptadas).toHaveLength(1);
  });

  it('no distingue mayúsculas en la serie transcrita', () => {
    expect(cruzar([una({ serie: 'a' })]).aceptadas).toHaveLength(1);
  });

  it('no dice nada de la reciente que todavía no aparece', () => {
    expect(cruzar([una()], [])).toEqual({ aceptadas: [], porRevisar: [] });
  });

  it('manda a revisar la anulada, la de otro número y la vieja que no aparece', () => {
    const anulada = cruzar([una()], [{ ...vista, estado: 'anulado' as never }]);
    const otra = cruzar([una({ numero: '11' })]);
    const vieja = cruzar([una({ emitidoEn: new Date('2026-03-01T12:00:00Z') })], []);
    for (const cruce of [anulada, otra, vieja]) {
      expect(cruce.aceptadas).toEqual([]);
      expect(cruce.porRevisar).toHaveLength(1);
    }
  });
});
