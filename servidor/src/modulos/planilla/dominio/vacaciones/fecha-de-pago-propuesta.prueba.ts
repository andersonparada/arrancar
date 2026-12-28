import { describe, expect, it } from 'vitest';
import { fechaDePagoPropuesta } from './fecha-de-pago-propuesta.js';

/** Semana de lunes a domingo: se descansa el domingo (y, con cinco días, también el sábado). */
const base = { fechaAncla: '2024-01-01', diasDeLaSemana: 6, asuetos: [], hoy: '2027-01-01' };
const asueto = (fecha: string, medioDia = false) => [{ fecha, medioDia }];

describe('la fecha de pago que se propone a las vacaciones', () => {
  it('es la víspera si es hábil', () => {
    expect(fechaDePagoPropuesta({ ...base, primerDia: '2027-03-10' })).toBe('2027-03-09');
  });

  it('saliendo el lunes, es el sábado; con semana de cinco días, el viernes', () => {
    expect(fechaDePagoPropuesta({ ...base, primerDia: '2027-03-15' })).toBe('2027-03-13');
    expect(fechaDePagoPropuesta({ ...base, primerDia: '2027-03-15', diasDeLaSemana: 5 })).toBe('2027-03-12');
  });

  it('respeta el descanso del grupo: quien descansa el miércoles cobra el martes', () => {
    expect(fechaDePagoPropuesta({ ...base, primerDia: '2027-03-11', fechaAncla: '2024-01-04' })).toBe('2027-03-09');
  });

  it('salta el asueto completo y se queda en el medio asueto', () => {
    const datos = { ...base, primerDia: '2027-03-10' };

    expect(fechaDePagoPropuesta({ ...datos, asuetos: asueto('2027-03-09') })).toBe('2027-03-08');
    expect(fechaDePagoPropuesta({ ...datos, asuetos: asueto('2027-03-09', true) })).toBe('2027-03-09');
  });

  it('cruza de mes hacia atrás', () => {
    expect(fechaDePagoPropuesta({ ...base, primerDia: '2027-03-01' })).toBe('2027-02-27');
  });

  it('si ya pasó, es hoy', () => {
    expect(fechaDePagoPropuesta({ ...base, primerDia: '2027-03-10', hoy: '2027-03-10' })).toBe('2027-03-10');
  });
});
