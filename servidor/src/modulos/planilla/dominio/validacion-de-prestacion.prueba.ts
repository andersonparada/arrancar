import { describe, expect, it } from 'vitest';
import { exigirPeriodoCerrado, PeriodoDePrestacionAbierto } from './bono-14.js';
import { esDePrestacionAnual, pagaDias, type DatosDePlanilla } from './datos-de-planilla.js';
import { PlanillaInvalida } from './errores-de-planilla.js';
import { validarDatosDePlanilla } from './validacion-de-planilla.js';

const bono = (cambios: Partial<DatosDePlanilla> = {}): DatosDePlanilla => ({
  grupoDePagoId: 'g',
  tipo: 'bono_14',
  complementaA: null,
  periodoDePrestacion: '2026-07-01',
  desde: '2027-07-09',
  hasta: '2027-07-09',
  fechaDePago: '2027-07-09',
  fechaDeDevengo: '2027-07-09',
  mesDeSeguridadSocial: '2027-07-01',
  localidadId: null,
  ...cambios,
});

const enUnDia = (fecha: string) => bono({ desde: fecha, hasta: fecha, fechaDePago: fecha, fechaDeDevengo: fecha });

describe('planilla de Bono 14: sus datos', () => {
  it('acepta el pago desde el 1 de julio, también después del 15', () => {
    for (const fecha of ['2027-07-01', '2027-07-09', '2027-07-30']) {
      expect(() => validarDatosDePlanilla(enUnDia(fecha))).not.toThrow();
    }
  });

  it('rechaza pagarlo antes de cerrar el período: en junio es un anticipo a mano', () => {
    expect(() => validarDatosDePlanilla(enUnDia('2027-06-30'))).toThrow(/anticipo a mano/);
  });

  it('exige el período y que todas las fechas sean la de pago', () => {
    expect(() => validarDatosDePlanilla(bono({ periodoDePrestacion: null }))).toThrow(PlanillaInvalida);
    expect(() => validarDatosDePlanilla(bono({ periodoDePrestacion: '2026-12-01' }))).toThrow(PlanillaInvalida);
    expect(() => validarDatosDePlanilla(bono({ fechaDeDevengo: '2027-06-30' }))).toThrow(/la de pago/);
  });

  it('las demás planillas no llevan período de prestación', () => {
    const ordinaria = bono({ tipo: 'ordinaria', desde: '2027-07-05', hasta: '2027-07-11' });
    expect(() => validarDatosDePlanilla(ordinaria)).toThrow(/período de prestación/);
  });

  it('no paga días y solo la ordinaria y la complementaria los pagan', () => {
    expect(esDePrestacionAnual('bono_14')).toBe(true);
    expect(['ordinaria', 'complementaria'].every((tipo) => pagaDias(tipo as never))).toBe(true);
    expect(['bono_14', 'finiquito', 'vacaciones'].some((tipo) => pagaDias(tipo as never))).toBe(false);
  });
});

describe('planilla de Bono 14: el período cerrado', () => {
  it('se prepara desde el 1 de julio; antes, ni el último día del período', () => {
    expect(() => exigirPeriodoCerrado('2026-07-01', '2027-07-01')).not.toThrow();
    for (const hoy of ['2027-02-15', '2027-06-30']) {
      expect(() => exigirPeriodoCerrado('2026-07-01', hoy)).toThrow(PeriodoDePrestacionAbierto);
    }
  });
});
