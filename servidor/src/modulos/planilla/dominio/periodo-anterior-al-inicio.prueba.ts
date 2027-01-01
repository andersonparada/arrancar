import { describe, expect, it } from 'vitest';
import {
  PeriodoAnteriorAlInicio,
  PlanillasAnterioresAlInicio,
  terminoAntesDelInicio,
  type FechasDeLaPlanilla,
} from './periodo-anterior-al-inicio.js';

const ordinaria: FechasDeLaPlanilla = { tipo: 'ordinaria', hasta: '2026-12-31', fechaDeDevengo: '2026-12-31' };
const conTodo = { contabilidad: true, bancos: true };
const mensaje = (planilla: FechasDeLaPlanilla, modulos = conTodo): string =>
  new PeriodoAnteriorAlInicio(planilla, { inicio: '2027-01-01', modulos }).message;

describe('el período terminado antes del inicio de la empresa', () => {
  it('es el que termina antes; el que cruza el inicio y el que no tiene inicio no', () => {
    expect(terminoAntesDelInicio(ordinaria, '2027-01-01')).toBe(true);
    expect(terminoAntesDelInicio(ordinaria, '2026-12-31')).toBe(false);
    expect(terminoAntesDelInicio({ ...ordinaria, hasta: '2027-01-03' }, '2027-01-01')).toBe(false);
    expect(terminoAntesDelInicio(ordinaria, null)).toBe(false);
  });

  it('en una prestación anual cuenta el día del devengo', () => {
    const bono = { tipo: 'bono_14' as const, hasta: '2027-07-15', fechaDeDevengo: '2026-07-15' };

    expect(terminoAntesDelInicio(bono, '2027-01-01')).toBe(true);
    expect(terminoAntesDelInicio({ ...bono, fechaDeDevengo: '2027-07-15' }, '2027-01-01')).toBe(false);
  });

  it('dice qué hacer con lo que todavía se debe, según lo que la cuenta tiene activo', () => {
    expect(mensaje(ordinaria)).toBe(
      'Este período terminó antes del inicio de la empresa en Arrancar (01/01/2027). Lo ya pagado va en los saldos ' +
        'iniciales. Si todavía debe esos sueldos, su contador los pone en la apertura y se pagan desde Bancos con un ' +
        'concepto ligado a Sueldos por pagar.',
    );
    expect(mensaje(ordinaria, { contabilidad: true, bancos: false })).not.toContain('Bancos');
    const sinContabilidad = mensaje(ordinaria, { contabilidad: false, bancos: true });
    expect(sinContabilidad).toContain('Si todavía debe esos sueldos, páguelos fuera de la planilla.');
    expect(sinContabilidad).not.toMatch(/contador|Bancos/);
  });

  it('al finiquito le habla de prestaciones', () => {
    expect(mensaje({ ...ordinaria, tipo: 'finiquito' })).toContain('esas prestaciones, su contador las pone');
  });

  it('dice cuántas planillas quedarían antes y hasta cuándo llega la más antigua', () => {
    const una = new PlanillasAnterioresAlInicio({ cantidad: 1, primera: '2027-01-15', inicio: '2027-02-01' });

    expect(una.message).toBe(
      'Hay 1 planilla aprobada que termina antes del 01/02/2027: llega hasta el 15/01/2027. ' +
        'Elija una fecha de inicio que no deje planillas fuera, o anúlelas.',
    );
  });
});
