import { describe, expect, it } from 'vitest';
import { loPagadoAparte, planGuardado, type PersonaPorEstimar, type RevisionPagada } from './plan-guardado.js';

const CONCEPTOS = { horasExtra: 'he' };

const labor = (forma: 'dia' | 'hora', { parte, horas = null }: { parte: number; horas?: number | null }) => ({
  id: forma,
  formaDeLaborId: forma,
  forma,
  seSumaAlDia: false,
  parte,
  horas,
  cantidad: null,
  precio: null,
  deLaForma: {
    id: forma,
    labor: forma,
    forma,
    unidad: null,
    usaJornalDeLaPersona: true,
    seSumaAlDia: false,
    conceptoId: forma,
    peligrosa: false,
  },
});

const guardada = (cambios: Partial<PersonaPorEstimar> = {}): PersonaPorEstimar => ({
  trabajadorId: 't',
  causa: null,
  trabajada: 10_000,
  tipoDePago: 'jornal',
  jornada: 800,
  horasQueEsperan: 0,
  horasExtra: null,
  conceptoDelJornal: 'jornal',
  enDescanso: false,
  revisiones: [],
  renglones: [labor('dia', { parte: 5_000 }), labor('dia', { parte: 5_000 })],
  ...cambios,
});

const aparte = (causa: RevisionPagada['causa'], horas: number | null, monto: number): RevisionPagada => ({
  causa,
  horas,
  atencion: 'pagada_aparte',
  precio: null,
  monto,
});

const conceptoYHoras = (novedades: { clase: string; cantidad: number; renglon: number | null }[]) =>
  novedades.filter(({ clase }) => clase === 'horas').map(({ cantidad, renglon }) => [cantidad, renglon]);

describe('el plan que se arma de un día guardado', () => {
  it('las horas que esperan no están; pagadas como extra, vuelven a la labor donde quedaron', () => {
    const horas = guardada({
      horasQueEsperan: 100,
      renglones: [labor('hora', { parte: 10_000, horas: 1300 })],
    });
    const atendida = {
      ...aparte('horas_sobre_el_maximo', 100, 0),
      atencion: 'pagada_como_extra' as const,
      monto: null,
    };

    expect(conceptoYHoras(planGuardado(horas, CONCEPTOS).novedades)).toEqual([[400, 0]]);
    expect(conceptoYHoras(planGuardado({ ...horas, revisiones: [atendida] }, CONCEPTOS).novedades)).toEqual([
      [400, 0],
      [100, 0],
    ]);
  });

  it('en descanso no nace ninguna novedad, y lo pagado aparte se reparte según la parte de cada labor', () => {
    const revisiones = [aparte('descanso_o_asueto', null, 25_001)];
    const plan = planGuardado(guardada({ enDescanso: true, revisiones }), CONCEPTOS);

    expect(plan.novedades).toEqual([]);
    expect(loPagadoAparte(plan, revisiones)).toEqual([12_501, 12_500]);
  });

  it('las horas escritas aparte y pagadas con un monto van a la labor de mayor parte', () => {
    const revisiones = [aparte('horas_extra_con_tareas', 200, 6_000)];
    const persona = guardada({
      horasExtra: 200,
      horasQueEsperan: 200,
      revisiones,
      renglones: [labor('dia', { parte: 3_000 }), labor('dia', { parte: 7_000 })],
    });

    expect(loPagadoAparte(planGuardado(persona, CONCEPTOS), revisiones)).toEqual([0, 6_000]);
  });

  it('sin atender no hay nada aparte', () => {
    const revisiones = [{ ...aparte('descanso_o_asueto', null, 100), atencion: null }];

    expect(loPagadoAparte(planGuardado(guardada({ enDescanso: true }), CONCEPTOS), revisiones)).toEqual([0, 0]);
  });
});
