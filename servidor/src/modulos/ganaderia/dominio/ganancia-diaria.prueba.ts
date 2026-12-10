import { describe, expect, it } from 'vitest';
import {
  diasEntre,
  gananciaDiaria,
  gananciaReciente,
  gananciasDeLaSerie,
  pesoPromedio,
  proyeccionALaMeta,
  sumarDias,
} from './ganancia-diaria.js';

const punto = (fecha: string, pesoKg: number) => ({ fecha, pesoKg });

describe('ganancia diaria', () => {
  it('cuenta los días entre fechas, también al cruzar de mes y de año', () => {
    expect(diasEntre('2026-01-01', '2026-01-31')).toBe(30);
    expect(diasEntre('2025-12-25', '2026-01-05')).toBe(11);
    expect(diasEntre('2026-02-01', '2026-01-01')).toBe(-31);
    expect(sumarDias('2026-02-20', 10)).toBe('2026-03-02');
  });

  it('es la diferencia de pesos entre los días, con tres decimales', () => {
    expect(gananciaDiaria(punto('2026-01-01', 300), punto('2026-01-31', 333))).toBe(1.1);
    expect(gananciaDiaria(punto('2026-01-01', 300), punto('2026-01-11', 308.5))).toBe(0.85);
    expect(gananciaDiaria(punto('2026-01-01', 300), punto('2026-01-15', 301))).toBe(0.071);
  });

  it('no se informa con menos de 7 días entre los pesajes (ruido de la báscula)', () => {
    expect(gananciaDiaria(punto('2026-01-01', 300), punto('2026-01-07', 310))).toBeNull();
    expect(gananciaDiaria(punto('2026-01-01', 300), punto('2026-01-08', 307))).toBe(1);
  });

  it('puede ser negativa si el animal perdió peso', () => {
    expect(gananciaDiaria(punto('2026-01-01', 300), punto('2026-01-11', 290))).toBe(-1);
  });

  it('calcula la ganancia de cada punto contra el anterior', () => {
    const serie = [punto('2026-01-01', 300), punto('2026-01-11', 310), punto('2026-01-13', 312)];
    expect(gananciasDeLaSerie(serie)).toEqual([null, 1, null]);
    expect(gananciasDeLaSerie([])).toEqual([]);
  });

  it('la ganancia reciente salta los pesajes demasiado cercanos al último', () => {
    const serie = [punto('2026-01-01', 300), punto('2026-01-11', 310), punto('2026-01-13', 312)];
    expect(gananciaReciente(serie)).toBe(1);
    expect(gananciaReciente([punto('2026-01-01', 300)])).toBeNull();
    expect(gananciaReciente([])).toBeNull();
    expect(gananciaReciente([punto('2026-01-01', 300), punto('2026-01-03', 302)])).toBeNull();
  });

  it('promedia las cabezas pesadas, sean todas o una muestra', () => {
    expect(pesoPromedio(12345, 30)).toBe(411.5);
    expect(pesoPromedio(200, 100)).toBe(2);
    expect(pesoPromedio(100, 3)).toBe(33.33);
  });
});

describe('proyección a la meta', () => {
  const actual = punto('2026-01-10', 350);

  it('dice cuándo llega a la meta al ritmo actual', () => {
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: 1, pesoMetaKg: 450 })).toEqual({
      dias: 100,
      fecha: '2026-04-20',
    });
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: 0.9, pesoMetaKg: 450 })).toEqual({
      dias: 112,
      fecha: '2026-05-02',
    });
  });

  it('con la meta alcanzada son cero días', () => {
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: null, pesoMetaKg: 340 })).toEqual({
      dias: 0,
      fecha: '2026-01-10',
    });
  });

  it('no proyecta sin meta, sin ganancia o con ganancia que no sube', () => {
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: 1, pesoMetaKg: null })).toBeNull();
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: null, pesoMetaKg: 450 })).toBeNull();
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: 0, pesoMetaKg: 450 })).toBeNull();
    expect(proyeccionALaMeta({ actual, gananciaKgPorDia: -0.5, pesoMetaKg: 450 })).toBeNull();
  });
});
