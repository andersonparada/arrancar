import { describe, expect, it } from 'vitest';
import {
  convencionDe,
  diasDeLaUnidad,
  diasDelRango,
  finDeLaSemana,
  inicioDeLaSemana,
  mesesCumplidos,
} from './calendario-de-calculo.js';

const comercial = convencionDe('mensual', '2026-03-31', 30);

describe('días del período (§3.9, paso 1)', () => {
  it('el mes comercial tiene 30 días aunque el mes tenga 31 o 28', () => {
    expect(diasDelRango({ desde: '2026-03-01', hasta: '2026-03-31' }, comercial)).toBe(30);
    expect(diasDelRango({ desde: '2026-02-01', hasta: '2026-02-28' }, convencionDe('mensual', '2026-02-28', 30))).toBe(
      30,
    );
  });

  it('las partes de un mes suman 30 sin importar dónde se corten', () => {
    const partes = [
      { desde: '2026-03-01', hasta: '2026-03-10' },
      { desde: '2026-03-11', hasta: '2026-03-31' },
    ];

    expect(partes.map((parte) => diasDelRango(parte, comercial))).toEqual([10, 20]);
    expect(
      diasDelRango({ desde: '2026-03-16', hasta: '2026-03-31' }, convencionDe('quincenal', '2026-03-31', 30)),
    ).toBe(15);
  });

  it('semanales y catorcenales cuentan los días reales, y con `dias_por_mes` nulo todos', () => {
    const semanal = convencionDe('semanal', '2026-03-08', 30);

    expect(diasDelRango({ desde: '2026-03-02', hasta: '2026-03-08' }, semanal)).toBe(7);
    expect(
      diasDelRango({ desde: '2026-03-01', hasta: '2026-03-31' }, convencionDe('mensual', '2026-03-31', null)),
    ).toBe(31);
  });

  it('el divisor del salario mensual es 30 o los días reales del mes', () => {
    expect(comercial.divisorMensual).toBe(30);
    expect(convencionDe('mensual', '2026-02-28', null).divisorMensual).toBe(28);
    expect(diasDeLaUnidad('mes', comercial)).toBe(30);
    expect(diasDeLaUnidad('quincena', comercial)).toBe(15);
    expect(diasDeLaUnidad('semana', comercial)).toBe(7);
  });
});

describe('semana de trabajo y antigüedad', () => {
  it('la semana empieza el día de la semana de la fecha ancla', () => {
    // El 2 de marzo de 2026 es lunes.
    expect(inicioDeLaSemana('2026-03-05', '2026-03-02')).toBe('2026-03-02');
    expect(inicioDeLaSemana('2026-03-01', '2026-03-02')).toBe('2026-02-23');
    expect(finDeLaSemana('2026-03-02')).toBe('2026-03-08');
    expect(inicioDeLaSemana('2026-03-04', '2026-02-25')).toBe('2026-03-04');
  });

  it('cuenta los meses cumplidos', () => {
    expect(mesesCumplidos('2025-12-01', '2026-03-10')).toBe(3);
    expect(mesesCumplidos('2025-12-15', '2026-03-10')).toBe(2);
    expect(mesesCumplidos('2026-03-10', '2026-03-01')).toBe(0);
  });
});
