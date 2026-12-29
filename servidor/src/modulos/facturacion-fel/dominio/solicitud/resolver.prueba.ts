import { describe, expect, it } from 'vitest';
import { exigirQuienPuedeResolver } from './resolver.js';

const caso = (cambios: object) => () =>
  exigirQuienPuedeResolver({ usuarioId: 'ana', solicitadaPor: 'ana', personas: 1, motivo: null, ...cambios });

describe('quién resuelve', () => {
  it('otra persona, sin más', () => {
    expect(caso({ usuarioId: 'beto', personas: 2 })).not.toThrow();
  });

  it('quien facturó no, si hay alguien más', () => {
    expect(caso({ personas: 2, motivo: 'revisé' })).toThrowError(/otra persona/);
  });

  it('un negocio de una persona, solo con motivo', () => {
    expect(caso({})).toThrowError(/motivo/);
    expect(caso({ motivo: 'Lo vi en el portal de la SAT' })).not.toThrow();
  });
});
