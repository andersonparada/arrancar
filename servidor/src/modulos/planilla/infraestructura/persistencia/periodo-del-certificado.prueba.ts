import { describe, expect, it } from 'vitest';
import { sumarPeriodoConComplementarias } from './periodo-del-certificado.js';

const recibo = (ordinaria: string, conExtraordinario: string) => ({
  desde: '2026-03-02',
  hasta: '2026-03-08',
  ordinaria,
  conExtraordinario,
});

describe('el período del certificado de trabajo', () => {
  it('sin complementarias da lo del recibo ordinario', () => {
    expect(sumarPeriodoConComplementarias(recibo('840.00', '965.50'), [])).toEqual({
      desde: '2026-03-02',
      hasta: '2026-03-08',
      ordinario: 84_000,
      extraordinario: 12_550,
    });
  });

  it('suma lo ordinario y lo extraordinario de las complementarias del mismo período', () => {
    const periodo = sumarPeriodoConComplementarias(recibo('840.00', '965.50'), [
      recibo('100.00', '100.00'),
      recibo('0.00', '25.00'),
    ]);
    expect(periodo).toMatchObject({ ordinario: 94_000, extraordinario: 15_050 });
  });

  it('un recibo sin bases cuenta cero', () => {
    const vacio = { desde: '2026-03-02', hasta: '2026-03-08', ordinaria: null, conExtraordinario: null };
    expect(sumarPeriodoConComplementarias(recibo('10.00', '10.00'), [vacio])).toMatchObject({ ordinario: 1_000 });
  });

  it('de un goce que toca el período suma solo lo de sus días dentro de él', () => {
    const goce = { desde: '2026-03-07', hasta: '2026-03-10', ordinaria: '560.00', conExtraordinario: null };
    expect(sumarPeriodoConComplementarias(recibo('560.00', '560.00'), [], [goce])).toMatchObject({
      ordinario: 84_000,
      extraordinario: 0,
    });
  });
});
