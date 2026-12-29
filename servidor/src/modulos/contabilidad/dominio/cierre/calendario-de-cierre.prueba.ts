import { describe, expect, it } from 'vitest';
import {
  etiquetaDeClave,
  fechasDeClave,
  mesesAtrasados,
  mesesDesdeElInicio,
  mesPendienteAnterior,
  mesesHasta,
  siguienteMesPorCerrar,
} from './calendario-de-cierre.js';

describe('fechasDeClave', () => {
  it('da el primer y el último día del mes, con los bisiestos', () => {
    expect(fechasDeClave({ ejercicio: 2026, mes: 1 })).toEqual({ desde: '2026-01-01', hasta: '2026-01-31' });
    expect(fechasDeClave({ ejercicio: 2028, mes: 2 })).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' });
    expect(fechasDeClave({ ejercicio: 2026, mes: 2 }).hasta).toBe('2026-02-28');
  });

  it('el período 13 es el 31 de diciembre', () => {
    expect(fechasDeClave({ ejercicio: 2026, mes: 13 })).toEqual({ desde: '2026-12-31', hasta: '2026-12-31' });
  });

  it('la etiqueta lleva el mes con dos cifras', () => {
    expect(etiquetaDeClave({ ejercicio: 2026, mes: 3 })).toBe('2026-03');
    expect(etiquetaDeClave({ ejercicio: 2026, mes: 13 })).toBe('2026-13');
  });
});

describe('mesesHasta', () => {
  it('en el ejercicio del inicio empieza en el mes del inicio', () => {
    const meses = mesesHasta({ ejercicio: 2026, mes: 5 }, '2026-03-15');
    expect(meses.map(etiquetaDeClave)).toEqual(['2026-03', '2026-04', '2026-05']);
  });

  it('en un ejercicio posterior empieza en enero, y el 13 llega hasta el 13', () => {
    expect(mesesHasta({ ejercicio: 2027, mes: 2 }, '2026-03-15').map(etiquetaDeClave)).toEqual(['2027-01', '2027-02']);
    expect(mesesHasta({ ejercicio: 2026, mes: 13 }, '2026-12-01').map(etiquetaDeClave)).toEqual(['2026-12', '2026-13']);
  });

  it('un mes anterior al inicio de la contabilidad no existe', () => {
    expect(() => mesesHasta({ ejercicio: 2026, mes: 2 }, '2026-03-15')).toThrowError(
      expect.objectContaining({ codigo: 'periodo_anterior_al_inicio' }),
    );
    expect(() => mesesHasta({ ejercicio: 2025, mes: 12 }, '2026-01-01')).toThrowError(
      expect.objectContaining({ codigo: 'periodo_anterior_al_inicio' }),
    );
  });
});

describe('siguienteMesPorCerrar', () => {
  const fechaDeInicio = '2026-04-01';

  it('sin nada cerrado es el mes del inicio', () => {
    expect(siguienteMesPorCerrar({ ultimoCerrado: null, fechaDeInicio })).toEqual({ ejercicio: 2026, mes: 4 });
  });

  it('después del último cerrado sigue el mes que le toca, y diciembre pasa a enero', () => {
    expect(siguienteMesPorCerrar({ ultimoCerrado: { ejercicio: 2026, mes: 4 }, fechaDeInicio })).toEqual({
      ejercicio: 2026,
      mes: 5,
    });
    expect(siguienteMesPorCerrar({ ultimoCerrado: { ejercicio: 2026, mes: 12 }, fechaDeInicio })).toEqual({
      ejercicio: 2027,
      mes: 1,
    });
    expect(siguienteMesPorCerrar({ ultimoCerrado: { ejercicio: 2026, mes: 13 }, fechaDeInicio })).toEqual({
      ejercicio: 2027,
      mes: 1,
    });
  });
});

describe('meses atrasados (C. Trib. art. 94 num. 4, P-5)', () => {
  const abiertos = [
    { ejercicio: 2026, mes: 1 },
    { ejercicio: 2026, mes: 2 },
    { ejercicio: 2026, mes: 3 },
    { ejercicio: 2026, mes: 13 },
  ];

  it('atrasado es el mes que terminó hace más de dos meses calendario', () => {
    expect(mesesAtrasados(abiertos, '2026-04-30').map(etiquetaDeClave)).toEqual(['2026-01']);
    expect(mesesAtrasados(abiertos, '2026-05-01').map(etiquetaDeClave)).toEqual(['2026-01', '2026-02']);
  });

  it('dentro de los dos meses siguientes todavía hay plazo, y el período 13 no cuenta', () => {
    expect(mesesAtrasados(abiertos, '2026-03-31')).toEqual([]);
    expect(mesesAtrasados([{ ejercicio: 2025, mes: 13 }], '2026-12-31')).toEqual([]);
  });

  it('cruza el cambio de año', () => {
    expect(mesesAtrasados([{ ejercicio: 2025, mes: 11 }], '2026-01-31').map(etiquetaDeClave)).toEqual([]);
    expect(mesesAtrasados([{ ejercicio: 2025, mes: 11 }], '2026-02-01').map(etiquetaDeClave)).toEqual(['2025-11']);
  });
});

describe('mesesDesdeElInicio', () => {
  it('lista cada mes desde el inicio hasta el de hoy, también entre ejercicios', () => {
    const meses = mesesDesdeElInicio({ fechaDeInicio: '2025-11-20', hoy: '2026-02-03' });
    expect(meses.map(etiquetaDeClave)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });

  it('antes del inicio no hay meses', () => {
    expect(mesesDesdeElInicio({ fechaDeInicio: '2026-06-01', hoy: '2026-03-01' })).toEqual([]);
  });
});

describe('mesPendienteAnterior', () => {
  const cerrado = (ejercicio: number, mes: number) => ({ ejercicio, mes, estado: 'cerrado' as const });
  const hasta11 = Array.from({ length: 11 }, (_, i) => cerrado(2026, i + 1));
  const pendiente = (periodos: ReturnType<typeof cerrado>[]) =>
    mesPendienteAnterior({ periodos, ultimoCerrado: periodos.at(-1) ?? null, fechaDeInicio: '2026-01-01' });

  it('con enero cerrado y diciembre anterior abierto, es diciembre', () => {
    expect(pendiente([...hasta11, cerrado(2027, 1)])).toEqual({ ejercicio: 2026, mes: 12 });
  });

  it('sin meses saltados, o sin nada cerrado, no hay ninguno', () => {
    expect(pendiente(hasta11)).toBeNull();
    expect(pendiente([])).toBeNull();
    expect(pendiente([...hasta11, cerrado(2026, 12), cerrado(2027, 1)])).toBeNull();
  });

  it('si quedaron varios atrás, ofrece el más antiguo, que es el que se puede cerrar', () => {
    expect(pendiente([...hasta11.slice(0, 10), cerrado(2027, 1)])).toEqual({ ejercicio: 2026, mes: 11 });
  });
});
