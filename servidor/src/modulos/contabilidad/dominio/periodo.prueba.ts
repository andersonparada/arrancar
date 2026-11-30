import { describe, expect, it } from 'vitest';
import { PartidaInvalida, PeriodoContableCerrado, PeriodoDefinitivo } from './errores-de-partida.js';
import { PeriodoNoEstaCerrado, PeriodoYaCerrado } from './cierre/errores-de-cierre.js';
import { Periodo, periodoDeFecha } from './periodo.js';

describe('el período de una fecha', () => {
  it('es el mes de la fecha, de su primer a su último día', () => {
    expect(periodoDeFecha('2026-09-15', false)).toMatchObject({
      ejercicio: 2026,
      mes: 9,
      desde: '2026-09-01',
      hasta: '2026-09-30',
      estado: 'abierto',
    });
  });

  it('febrero respeta los años bisiestos', () => {
    expect(periodoDeFecha('2028-02-10', false).hasta).toBe('2028-02-29');
    expect(periodoDeFecha('2027-02-10', false).hasta).toBe('2027-02-28');
  });

  it('el período 13 es el 31 de diciembre y solo admite esa fecha', () => {
    expect(periodoDeFecha('2026-12-31', true)).toMatchObject({ mes: 13, desde: '2026-12-31', hasta: '2026-12-31' });
    expect(() => periodoDeFecha('2026-12-30', true)).toThrow(PartidaInvalida);
  });

  it('rechaza las fechas que no existen', () => {
    for (const fecha of ['2026-02-30', '2026-13-01', '2026-9-1', 'ayer']) {
      expect(() => periodoDeFecha(fecha, false)).toThrow(PartidaInvalida);
    }
  });
});

describe('escribir en un período', () => {
  const periodo = (estado: 'abierto' | 'cerrado' | 'definitivo') =>
    Periodo.reconstruir({ ...periodoDeFecha('2026-09-15', false), estado });

  it('solo se escribe en uno abierto', () => {
    expect(() => periodo('abierto').exigirAbierto()).not.toThrow();
    expect(() => periodo('cerrado').exigirAbierto()).toThrow(PeriodoContableCerrado);
    expect(() => periodo('definitivo').exigirAbierto()).toThrow(PeriodoDefinitivo);
  });

  it('se nombra con el ejercicio y el mes', () => {
    expect(periodo('abierto').etiqueta).toBe('2026-09');
  });

  it('solo se cierra uno abierto y solo se reabre uno cerrado', () => {
    expect(() => periodo('abierto').exigirCerrable()).not.toThrow();
    expect(() => periodo('cerrado').exigirCerrable()).toThrow(PeriodoYaCerrado);
    expect(() => periodo('definitivo').exigirCerrable()).toThrow(PeriodoDefinitivo);
    expect(() => periodo('cerrado').exigirReabrible()).not.toThrow();
    expect(() => periodo('abierto').exigirReabrible()).toThrow(PeriodoNoEstaCerrado);
    expect(() => periodo('definitivo').exigirReabrible()).toThrow(PeriodoDefinitivo);
  });
});
