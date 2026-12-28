import { describe, expect, it } from 'vitest';
import { resultadoDeTraer } from './traer-de-cultivos';

describe('traer las labores de Cultivos', () => {
  it('dice lo que se hizo y lo que falta', () => {
    expect(resultadoDeTraer({ creadas: 2, enlazadas: 3, conDestino: 0, saltadas: [] })).toBe(
      'Se enlazaron 3 labores de Cultivos. Se crearon 2 labores: póngales precio.',
    );
    expect(resultadoDeTraer({ creadas: 0, enlazadas: 1, conDestino: 0, saltadas: [] })).toContain(
      'No hizo falta crear ninguna.',
    );
    expect(resultadoDeTraer({ creadas: 0, enlazadas: 0, conDestino: 0, saltadas: [] })).toBe(
      'No había labores de Cultivos por traer.',
    );
    expect(resultadoDeTraer({ creadas: 0, enlazadas: 0, conDestino: 2, saltadas: [] })).toBe(
      'No había labores de Cultivos por traer. 2 labores sin destino ahora van al trabajo común del campo.',
    );
  });

  it('nombra las que se saltó por tener otro destino y pide otro nombre', () => {
    const traido = { creadas: 0, enlazadas: 0, conDestino: 0, saltadas: ['Chapeo', 'Riego'] };

    expect(resultadoDeTraer(traido)).toBe(
      'No se enlazó ninguna labor. No se enlazaron porque ya tienen otro destino: «Chapeo» y «Riego». Para anotarlas en las siembras, use otro nombre en Cultivos, Tipos de labor, y vuelva a traerlas.',
    );
    expect(resultadoDeTraer({ ...traido, enlazadas: 1 })).toContain('Se enlazaron 1 labor');
  });
});
