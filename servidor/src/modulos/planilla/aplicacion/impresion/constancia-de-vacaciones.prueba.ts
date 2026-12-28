import { describe, expect, it } from 'vitest';
import { regresoDelGoce } from '../../dominio/vacaciones/dias-del-goce.js';
import type { ConstanciaDeVacaciones } from '../dto/constancia-de-vacaciones.dto.js';
import { armarConstanciaDeVacaciones } from './texto-de-la-constancia-de-vacaciones.js';

const constancia: ConstanciaDeVacaciones = {
  trabajador: { nombre: 'Juana Pérez', codigo: 'T-7', puesto: 'Peón' },
  primerDia: '2027-03-01',
  ultimoDia: '2027-03-17',
  regreso: '2027-03-18',
  diasCalendario: 17,
  diasHabiles: '15.00',
  saldo: '0.00',
  pago: 'planilla',
  planilla: { id: 'p', numero: 3, anio: 2027, estado: 'aprobada', fechaDePago: '2027-02-28', pagadoEl: null },
  reimpresionDe: null,
  version: 1,
};

const valorDe = (rotulo: string, cambios: Partial<ConstanciaDeVacaciones> = {}) =>
  armarConstanciaDeVacaciones({ ...constancia, ...cambios }).filas.find((fila) => fila.rotulo === rotulo)?.valor;

describe('la constancia de vacaciones', () => {
  it('dice las fechas con su día de la semana y los días', () => {
    expect(valorDe('Sale de vacaciones')).toBe('lunes 01/03/2027');
    expect(valorDe('Regresa a trabajar')).toBe('jueves 18/03/2027');
    expect(valorDe('Días de vacaciones')).toBe('15 días de trabajo');
    expect(valorDe('Le quedan pendientes')).toBe('0 días de años ya cumplidos');
  });

  it('dice cómo se pagan sin ningún monto', () => {
    expect(valorDe('Pago')).toBe('En la planilla de vacaciones 3/2027, con pago programado para el 28/02/2027.');
    expect(valorDe('Pago', { planilla: null })).toBe('Se pagan aparte de su sueldo, en una planilla de vacaciones.');
    expect(valorDe('Pago', { pago: 'con_su_sueldo' })).toBe('Se pagan con su sueldo de esos días.');
    expect(valorDe('Pago', { pago: 'ya_pagado' })).toBe('Estas vacaciones ya estaban pagadas.');
  });

  it('solo afirma la fecha de un pago que consta', () => {
    const planilla = { ...constancia.planilla!, estado: 'pagada' as const, pagadoEl: '2027-03-02' };
    expect(valorDe('Pago', { planilla })).toBe('En la planilla de vacaciones 3/2027. Se pagó el 02/03/2027.');
  });

  it('sin saldo conocido no inventa lo pendiente', () => {
    expect(valorDe('Le quedan pendientes', { saldo: null })).toBeUndefined();
  });
});

describe('el regreso de un goce registrado', () => {
  const calendario = { fechaAncla: '2027-03-01', diasDeLaSemana: 6, asuetos: [] };

  it('es el primer día de trabajo después del último', () => {
    expect(regresoDelGoce({ primerDia: '2027-03-01', diasHabiles: 15, ...calendario }, 17)).toBe('2027-03-18');
  });

  it('reconoce el sábado libre por los días calendario guardados', () => {
    expect(regresoDelGoce({ primerDia: '2027-03-04', diasHabiles: 2, ...calendario }, 4)).toBe('2027-03-08');
  });
});
