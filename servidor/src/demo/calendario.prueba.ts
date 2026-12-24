import { describe, expect, it } from 'vitest';
import { diaDeLaSemana } from '../modulos/core/calendario/dominio/fecha-iso.js';
import {
  AVISO_DE_ENSAYO,
  calendarioDeLaDemo,
  cortesDePapaya,
  DiaDeDemoInvalido,
  diasDeLaSemanaEnCurso,
  FIESTAS_DE_LA_FINCA,
  habil,
  jornadaDe,
} from './calendario.js';

const de = (dia: string) => calendarioDeLaDemo(dia, dia);
const FECHAS = [
  '2027-01-04',
  '2027-01-05',
  '2027-01-08',
  '2027-01-15',
  '2027-01-29',
  '2027-02-01',
  '2027-03-29',
  '2026-12-21',
];

describe('el día en que se enseña por primera vez', () => {
  const calendario = de('2027-01-04');

  it('parte del lunes 4 de enero', () => {
    expect(calendario).toMatchObject({
      lunesBase: '2027-01-04',
      aviso: null,
      inicioDeLaFinca: '2026-06-01',
      origenDesde: '2026-11-02',
      mesesCompletos: ['2026-09', '2026-10', '2026-11', '2026-12'],
    });
  });

  it('tiene nueve semanas de planilla y solo la última sin aprobar', () => {
    expect(calendario.semanasDePlanilla).toHaveLength(9);
    expect(calendario.semanasDePlanilla.filter((s) => !s.aprobada)).toEqual([
      { desde: '2026-12-28', hasta: '2027-01-03', aprobada: false },
    ]);
  });

  it('tiene 17 cortes de papaya, del 7 de septiembre al 28 de diciembre', () => {
    const cortes = cortesDePapaya(calendario);
    expect(cortes).toHaveLength(17);
    expect([cortes[0], cortes.at(-1)]).toEqual(['2026-09-07', '2026-12-28']);
  });
});

describe('los demás días', () => {
  it.each(['2027-01-05', '2027-01-08', '2027-01-15', '2027-01-29'])(
    'con %s la historia de 2026 es la misma y solo se agregan semanas',
    (dia) => {
      const [base, calendario] = [de('2027-01-04'), de(dia)];
      expect(calendario).toMatchObject({ lunesBase: '2027-01-04', aviso: null, origenDesde: base.origenDesde });
      expect(calendario.mesesCompletos).toEqual(base.mesesCompletos);
      expect(calendario.semanasDePlanilla.length).toBeGreaterThanOrEqual(9);
      expect(calendario.semanasDePlanilla.filter((s) => !s.aprobada)).toHaveLength(1);
      expect(calendario.semanasDePlanilla.at(-1)!.aprobada).toBe(false);
    },
  );

  it('corta papaya cada lunes y no carga el de la semana en que se enseña', () => {
    const viernes = cortesDePapaya(de('2027-01-15'));
    expect(viernes.at(-1)).toBe('2027-01-04');
    expect(viernes.slice(0, 17)).toEqual(cortesDePapaya(de('2027-01-04')));
    expect(viernes.map(diaDeLaSemana).every((dia) => dia === 1)).toBe(true);
  });

  it('anota los días ya trabajados de la semana en curso', () => {
    expect(diasDeLaSemanaEnCurso(de('2027-01-04'))).toEqual([]);
    expect(diasDeLaSemanaEnCurso(de('2027-01-07'))).toEqual(['2027-01-04', '2027-01-05', '2027-01-06']);
  });

  it.each(['2027-02-01', '2027-03-29', '2026-12-21', '2027-01-10'])('con %s avisa que es ensayo', (dia) => {
    expect(de(dia).aviso).toBe(AVISO_DE_ENSAYO);
    expect(diaDeLaSemana(de(dia).lunesBase)).toBe(1);
  });

  it('se niega si el día es posterior a hoy', () => {
    expect(() => calendarioDeLaDemo('2027-01-05', '2027-01-04')).toThrow(DiaDeDemoInvalido);
  });
});

describe('días sin trabajo', () => {
  it('usa el día hábil anterior en domingo, asueto, fiesta local, 24 y 31 de diciembre', () => {
    expect(habil('2027-01-03')).toBe('2027-01-02');
    expect(habil('2026-09-15')).toBe('2026-09-14');
    expect(habil('2026-12-08', FIESTAS_DE_LA_FINCA)).toBe('2026-12-07');
    expect(habil('2026-12-08')).toBe('2026-12-08');
    expect(habil('2026-12-25')).toBe('2026-12-23');
  });

  it('el 24 y el 31 de diciembre se trabaja medio día, y el 10 de mayo no es de todos', () => {
    expect(jornadaDe('2026-12-24')).toBe('medio_dia');
    expect(jornadaDe('2026-12-31')).toBe('medio_dia');
    expect(jornadaDe('2027-05-10')).toBe('completa');
  });

  it.each(FECHAS)('con %s nada cae en domingo, asueto o fiesta, ni después del día', (dia) => {
    const calendario = de(dia);
    const cortes = cortesDePapaya(calendario);
    expect(cortes.filter((fecha) => jornadaDe(fecha, FIESTAS_DE_LA_FINCA) !== 'completa')).toEqual([]);
    expect([...cortes, ...diasDeLaSemanaEnCurso(calendario)].filter((fecha) => fecha >= dia)).toEqual([]);
  });
});
