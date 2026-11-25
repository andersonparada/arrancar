import { describe, expect, it } from 'vitest';
import { cuotasDelCalendario, MAXIMO_DE_CUOTAS, type ReglasDelCalendario } from './calendario-de-renta.js';
import { ContratoInvalido } from './errores-de-contrato.js';

const reglas = (cambios: Partial<ReglasDelCalendario> = {}): ReglasDelCalendario => ({
  periodicidad: 'mensual',
  fechaDeInicio: '2026-01-01',
  diaDeVencimiento: null,
  hasta: '2026-12-31',
  fechaDeFin: '2026-12-31',
  ...cambios,
});

describe('cuotasDelCalendario', () => {
  it('genera doce cuotas mensuales de un año, cada una con lo que cubre', () => {
    const cuotas = cuotasDelCalendario(reglas());
    expect(cuotas).toHaveLength(12);
    expect(cuotas[0]).toEqual({
      numero: 1,
      vencimiento: '2026-01-01',
      periodoDesde: '2026-01-01',
      periodoHasta: '2026-01-31',
    });
    expect(cuotas[1]).toMatchObject({ numero: 2, periodoDesde: '2026-02-01', periodoHasta: '2026-02-28' });
    expect(cuotas[11]).toMatchObject({ numero: 12, periodoDesde: '2026-12-01', periodoHasta: '2026-12-31' });
  });

  it('conserva el día del inicio y baja al fin de mes cuando el día no existe', () => {
    const cuotas = cuotasDelCalendario(reglas({ fechaDeInicio: '2026-01-31', fechaDeFin: null, hasta: '2026-05-31' }));
    expect(cuotas.map((c) => c.periodoDesde)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
    expect(cuotas[0]?.periodoHasta).toBe('2026-02-27');
    expect(cuotas[1]?.periodoHasta).toBe('2026-03-30');
  });

  it('usa el 29 de febrero en los años bisiestos', () => {
    const cuotas = cuotasDelCalendario(reglas({ fechaDeInicio: '2028-01-30', fechaDeFin: null, hasta: '2028-03-01' }));
    expect(cuotas.map((c) => c.periodoDesde)).toEqual(['2028-01-30', '2028-02-29']);
  });

  it('con día de vencimiento, vence ese día dentro del mes de lo que cubre', () => {
    const cuotas = cuotasDelCalendario(reglas({ diaDeVencimiento: 5 }));
    expect(cuotas[0]?.vencimiento).toBe('2026-01-05');
    expect(cuotas[11]?.vencimiento).toBe('2026-12-05');
  });

  it('con día 31, vence el último día de los meses cortos', () => {
    const cuotas = cuotasDelCalendario(reglas({ diaDeVencimiento: 31 }));
    expect(cuotas.slice(0, 4).map((c) => c.vencimiento)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('si el día de vencimiento ya pasó dentro del primer período, vence el mes siguiente', () => {
    const cuotas = cuotasDelCalendario(reglas({ fechaDeInicio: '2026-01-15', diaDeVencimiento: 5, fechaDeFin: null }));
    expect(cuotas[0]).toMatchObject({ periodoDesde: '2026-01-15', vencimiento: '2026-02-05' });
    expect(cuotas[1]).toMatchObject({ periodoDesde: '2026-02-15', vencimiento: '2026-03-05' });
  });

  it('la última cuota cubre hasta el fin del contrato, sin prorratear', () => {
    const cuotas = cuotasDelCalendario(reglas({ periodicidad: 'trimestral', fechaDeFin: '2026-11-30' }));
    expect(cuotas).toHaveLength(4);
    expect(cuotas[3]).toMatchObject({ periodoDesde: '2026-10-01', periodoHasta: '2026-11-30' });
  });

  it.each([
    ['bimestral', 6],
    ['trimestral', 4],
    ['semestral', 2],
    ['anual', 1],
  ] as const)('una renta %s de un año da %i cuotas', (periodicidad, cantidad) => {
    expect(cuotasDelCalendario(reglas({ periodicidad }))).toHaveLength(cantidad);
  });

  it('un contrato indefinido llega hasta el horizonte dado', () => {
    const cuotas = cuotasDelCalendario(reglas({ fechaDeFin: null, hasta: '2027-12-31' }));
    expect(cuotas).toHaveLength(24);
    expect(cuotas[23]?.periodoHasta).toBe('2027-12-31');
  });

  it.each(['por_cosecha', 'unica'] as const)('%s da una sola cuota en la fecha de inicio', (periodicidad) => {
    const cuotas = cuotasDelCalendario(reglas({ periodicidad, fechaDeInicio: '2026-06-15' }));
    expect(cuotas).toEqual([
      { numero: 1, vencimiento: '2026-06-15', periodoDesde: '2026-06-15', periodoHasta: '2026-12-31' },
    ]);
  });

  it('una cuota única de un contrato indefinido cubre solo su día', () => {
    const [cuota] = cuotasDelCalendario(reglas({ periodicidad: 'unica', fechaDeFin: null }));
    expect(cuota?.periodoHasta).toBe('2026-01-01');
  });

  it('no genera nada si el inicio queda después del horizonte', () => {
    expect(cuotasDelCalendario(reglas({ hasta: '2025-12-31' }))).toEqual([]);
  });

  it('rechaza un calendario de más de mil doscientas cuotas', () => {
    const largo = reglas({ fechaDeFin: null, hasta: '2200-01-01' });
    expect(() => cuotasDelCalendario(largo)).toThrow(ContratoInvalido);
    expect(MAXIMO_DE_CUOTAS).toBe(1200);
  });
});
