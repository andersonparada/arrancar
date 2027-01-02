import { describe, expect, it } from 'vitest';
import { indicadoresDeLaHembra } from './indicadores-de-la-hembra';

describe('los indicadores de la hembra', () => {
  it('dice la unidad en singular con uno y raya sin dato', () => {
    const valores = indicadoresDeLaHembra({
      diasAbiertos: null,
      intervaloEntrePartosDias: 380,
      serviciosPorConcepcion: 1,
      edadAlPrimerPartoMeses: 1,
      duracionDeLaLactanciaDias: 1,
    }).map((indicador) => indicador.valor);
    expect(valores).toEqual(['—', '380 días', '1', '1 mes', '1 día']);
  });
});
