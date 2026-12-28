import { describe, expect, it } from 'vitest';
import { sumarDias } from '../periodos-de-planilla.js';
import { anclaDelDescanso, diaDeDescansoDe, esDiaDeDescanso, inicioDeLaSemana } from './calendario-de-calculo.js';

/** Del domingo 1 al sábado 7 de marzo de 2026. */
const DIAS = Array.from({ length: 7 }, (_, dia) => ({ dia, fecha: sumarDias('2026-03-01', dia) }));

describe('el día de descanso de un grupo', () => {
  it.each(DIAS)(
    'el ancla del descanso $dia empieza la semana al día siguiente y descansa ese día',
    ({ dia, fecha }) => {
      const ancla = anclaDelDescanso(dia);

      expect(diaDeDescansoDe(ancla)).toBe(dia);
      expect(inicioDeLaSemana(sumarDias(fecha, 1), ancla)).toBe(sumarDias(fecha, 1));
      expect(esDiaDeDescanso(fecha, ancla, 6)).toBe(true);
      expect(esDiaDeDescanso(sumarDias(fecha, -1), ancla, 6)).toBe(false);
    },
  );

  it.each(DIAS)('con cinco días descansa el $dia y el anterior', ({ dia, fecha }) => {
    const ancla = anclaDelDescanso(dia);

    expect(esDiaDeDescanso(fecha, ancla, 5)).toBe(true);
    expect(esDiaDeDescanso(sumarDias(fecha, -1), ancla, 5)).toBe(true);
    expect(esDiaDeDescanso(sumarDias(fecha, -2), ancla, 5)).toBe(false);
  });
});
