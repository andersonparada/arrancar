import { describe, expect, it } from 'vitest';
import { estimarPersona, type ReglaDeLaCuotaMinima } from './cuota-minima.js';
import type { PersonaDelMes } from './datos-de-la-cuota-minima.js';
import { diasDe, faltanPlanillasDelMes, periodosDelMes } from './periodos-del-mes.js';

/** CE2 agrícola 2027: Q126.36 al día y Q3,843.44 al mes (los casos del dictamen del contador). */
const MINIMO_2027 = { diario: 12636, mensual: 384344 };
const MINIMO_2026 = { diario: 11921, mensual: 362600 };
const TASAS = ['4.83', '10.67'];

const semanal: PersonaDelMes = {
  trabajadorId: 't1',
  nombre: 'Persona de ejemplo',
  salarioCentavos: 117936,
  cuotasCentavos: 18280,
  conPagos: true,
  destino: 'produccion',
  localidadId: 'finca',
  actividad: 'agricola',
  departamentoCodigo: '05',
  grupoId: 'g1',
  periodicidad: 'semanal',
  fechaAncla: '2026-12-28',
  relaciones: [{ desde: '2026-01-05', hasta: null }],
  variasCondiciones: false,
  conSuspension: false,
};

function regla(mes: string, extra: Partial<ReglaDeLaCuotaMinima> = {}): ReglaDeLaCuotaMinima {
  return {
    mes,
    base: 'por_dias',
    tasas: TASAS,
    circunscripcion: 2,
    minimoDe: (fecha) => (fecha < '2027-01-01' ? MINIMO_2026 : MINIMO_2027),
    diasDelPeriodo: diasDe(periodosDelMes(semanal, mes)),
    ...extra,
  };
}

describe('los días que entran en el mes', () => {
  it('son las semanas completas que terminan en él', () => {
    expect(periodosDelMes(semanal, '2027-01-01')).toHaveLength(5);
    expect(periodosDelMes(semanal, '2027-03-01')).toEqual([
      { desde: '2027-03-01', hasta: '2027-03-07' },
      { desde: '2027-03-08', hasta: '2027-03-14' },
      { desde: '2027-03-15', hasta: '2027-03-21' },
      { desde: '2027-03-22', hasta: '2027-03-28' },
    ]);
  });

  it('faltan planillas si alguien seguía en la empresa al terminar una semana sin aprobar', () => {
    const aprobados = periodosDelMes(semanal, '2027-03-01').map((periodo) => ({ grupoId: 'g1', ...periodo }));
    const corte = (hechos: typeof aprobados) => ({ mes: '2027-03-01', aprobados: hechos, inicioDeLaEmpresa: null });
    expect(faltanPlanillasDelMes([semanal], corte(aprobados))).toBe(false);
    expect(faltanPlanillasDelMes([semanal], corte(aprobados.slice(1)))).toBe(true);
    const salio = { ...semanal, relaciones: [{ desde: '2026-01-05', hasta: '2027-03-03' }] };
    expect(faltanPlanillasDelMes([salio], corte(aprobados.slice(1)))).toBe(false);
  });
});

describe('el estimado de la cuota mínima', () => {
  it('el eventual con relación abierta todo el mes paga sobre los días del período, con el máximo a la vista', () => {
    const persona = estimarPersona(semanal, regla('2027-03-01'));
    expect(persona).toMatchObject({ calculado: true, baseCentavos: 353808, diasDeRelacion: 28, diasDelPeriodo: 28 });
    expect(persona.ajusteCentavos).toBe(36560);
    expect(persona.ajusteMaximoCentavos).toBe(41293);
    expect(persona.baseMesCompletoCentavos).toBe(384344);
  });

  it('quien trabajó y cobró todos los días de un mes de cuatro semanas no tiene ajuste por días', () => {
    const completa = { ...semanal, salarioCentavos: 353808, cuotasCentavos: 54840 };
    expect(estimarPersona(completa, regla('2027-03-01')).ajusteCentavos).toBe(0);
    const literal = estimarPersona(completa, regla('2027-03-01', { base: 'mes_completo' }));
    expect(literal.ajusteCentavos).toBe(4733);
  });

  it('una relación de una semana de verdad es proporcional y no tiene ajuste', () => {
    const deUnaSemana = {
      ...semanal,
      salarioCentavos: 88452,
      cuotasCentavos: 13710,
      relaciones: [{ desde: '2027-03-08', hasta: '2027-03-14' }],
    };
    expect(estimarPersona(deUnaSemana, regla('2027-03-01'))).toMatchObject({ baseCentavos: 88452, ajusteCentavos: 0 });
  });

  it('usa el mínimo de cada fecha: enero de 2027 incluye cuatro días de 2026', () => {
    const persona = estimarPersona(semanal, regla('2027-01-01'));
    expect(persona.baseCentavos).toBe(4 * 11921 + 31 * 12636);
  });

  it('quien entró a medio mes en un grupo mensual prorratea el mínimo mensual por sus días de relación', () => {
    const mensual: PersonaDelMes = {
      ...semanal,
      periodicidad: 'mensual',
      salarioCentavos: 151632,
      cuotasCentavos: 23503,
      relaciones: [{ desde: '2027-04-16', hasta: null }],
    };
    const persona = estimarPersona(mensual, regla('2027-04-01'));
    expect(persona).toMatchObject({ baseCentavos: 192172, diasDeRelacion: 15, diasDelPeriodo: 30 });
    expect(persona.ajusteCentavos).toBe(6284);
  });

  it('con varias relaciones en el mes cada día cuenta una vez', () => {
    const dos = {
      ...semanal,
      relaciones: [
        { desde: '2027-03-01', hasta: '2027-03-10' },
        { desde: '2027-03-09', hasta: null },
      ],
    };
    expect(estimarPersona(dos, regla('2027-03-01')).diasDeRelacion).toBe(28);
  });

  it('sin pago en el mes o sin circunscripción no estima: lo lista para preguntar', () => {
    const sinPago = estimarPersona({ ...semanal, conPagos: false, salarioCentavos: 0 }, regla('2027-03-01'));
    expect(sinPago).toMatchObject({ calculado: false, ajusteCentavos: 0, revisar: ['sin_pago_en_el_mes'] });
    const sinLugar = estimarPersona(semanal, regla('2027-03-01', { circunscripcion: null }));
    expect(sinLugar.revisar).toEqual(['sin_circunscripcion']);
  });
});
