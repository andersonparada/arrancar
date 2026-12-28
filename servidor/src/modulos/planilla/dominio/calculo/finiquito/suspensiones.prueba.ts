import { describe, expect, it } from 'vitest';
import { pagado, suspendido } from './suspension-en-el-promedio.soporte.js';
import { diasSuspendidos } from './suspensiones.js';
import { diasDeLosRangos, rangosLaborados } from './tiempo-laborado.js';

const MARZO = { rangos: [{ desde: '2027-03-01', hasta: '2027-03-31' }], divisorDelSeptimo: 6 };

describe('días suspendidos (S)', () => {
  it('seis días anotados por semana valen lo mismo que siete suspendidos', () => {
    const porDia = [
      ...['01', '02', '03', '04', '05', '06'].map((dia) => suspendido(`2027-03-${dia}`)),
      suspendido('2027-03-08', '6'),
    ];

    expect(diasSuspendidos(porDia, MARZO)).toBe(14);
    expect(diasSuspendidos([suspendido('2027-03-01', '14')], MARZO)).toBe(14);
  });

  it('con un día pagado en la semana, el descanso no se une; y lo pagado no cuenta como suspendido', () => {
    const anotaciones = [suspendido('2027-03-01', '3'), pagado('2027-03-04')];

    expect(diasSuspendidos(anotaciones, MARZO)).toBe(3);
    expect(diasSuspendidos([...anotaciones, pagado('2027-03-02')], MARZO)).toBe(2);
  });

  it('se corta a los rangos y con semana de 5 días une el sábado y el domingo', () => {
    expect(diasSuspendidos([suspendido('2027-02-24', '10')], MARZO)).toBe(6);
    expect(diasSuspendidos([suspendido('2027-03-01', '5')], { ...MARZO, divisorDelSeptimo: 5 })).toBe(7);
  });
});

describe('la incapacidad anotada de lunes a sábado (SUSP-1)', () => {
  const delIgss = (fecha: string, cantidad: string) => ({ ...suspendido(fecha, cantidad), igss: true });

  it('a sueldo fijo, solo el primer lunes va fuera: el de la segunda semana se rebajó', () => {
    const anotaciones = [delIgss('2027-03-01', '6'), delIgss('2027-03-08', '6')];

    expect(diasSuspendidos(anotaciones, { ...MARZO, conSueldo: () => true })).toBe(11);
  });

  it('el asueto sin anotar en medio cuenta como suspendido y no abre otra incapacidad', () => {
    const anotaciones = [delIgss('2027-03-01', '2'), delIgss('2027-03-04', '1')];
    const asuetos = new Set(['2027-03-03']);

    expect(diasSuspendidos(anotaciones, { ...MARZO, asuetos })).toBe(5);
    expect(diasSuspendidos(anotaciones, MARZO)).toBe(4);
    expect(diasSuspendidos(anotaciones, { ...MARZO, asuetos, conSueldo: () => true })).toBe(2);
  });
});

describe('tiempo laborado de una cadena (D)', () => {
  it('no cuenta el hueco entre dos temporadas; lo anterior a la primera relación sí', () => {
    const cadena = [
      { relacionId: 'b', desde: '2027-05-03', hasta: null },
      { relacionId: 'a', desde: '2027-01-04', hasta: '2027-03-31' },
    ];

    expect(diasDeLosRangos(rangosLaborados({ desde: '2027-01-04', hasta: '2027-06-30' }, cadena))).toBe(146);
    expect(diasDeLosRangos(rangosLaborados({ desde: '2026-12-28', hasta: '2027-01-10' }, cadena))).toBe(14);
  });
});

describe('el día de una suspensión que sí se pagó (SUSP-1)', () => {
  it('a jornal, el primer día pagado deja de contar como suspendido; sin pagarlo, cuenta', () => {
    const anotaciones = [suspendido('2027-03-01', '3')];

    expect(diasSuspendidos(anotaciones, MARZO)).toBe(4);
    expect(diasSuspendidos([...anotaciones, pagado('2027-03-01')], MARZO)).toBe(2);
  });
});
