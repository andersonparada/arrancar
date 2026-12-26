import { describe, expect, it } from 'vitest';
import { resultadoDeTraer } from './traer-de-cultivos';

describe('traer las labores de Cultivos', () => {
  it('dice lo que se hizo y lo que falta', () => {
    expect(resultadoDeTraer({ creadas: 2, enlazadas: 3, conDestino: 0 })).toBe(
      'Se enlazaron 3 labores de Cultivos. Se crearon 2 labores: póngales precio.',
    );
    expect(resultadoDeTraer({ creadas: 0, enlazadas: 1, conDestino: 0 })).toContain('No hizo falta crear ninguna.');
    expect(resultadoDeTraer({ creadas: 0, enlazadas: 0, conDestino: 0 })).toBe(
      'No había labores de Cultivos por traer.',
    );
    expect(resultadoDeTraer({ creadas: 0, enlazadas: 0, conDestino: 2 })).toBe(
      'No había labores de Cultivos por traer. 2 labores sin destino ahora van al trabajo común del campo.',
    );
  });
});
