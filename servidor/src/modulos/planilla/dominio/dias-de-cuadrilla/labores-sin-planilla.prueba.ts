import { describe, expect, it } from 'vitest';
import { resumirLaboresSinPlanilla } from './labores-sin-planilla.js';

const labor = {
  laborDelDiaId: 'a',
  salarialCentavos: 10_000,
  salarialConIgssCentavos: 10_000,
  bonificacionCentavos: 833,
  renglonesPendientes: 1,
  renglonesIncompletos: 0,
};

describe('las labores sin planilla aprobada', () => {
  it('suma las cargas sobre el total y las cuotas solo sobre quienes cotizan', () => {
    const sinIgss = { ...labor, laborDelDiaId: 'b', salarialConIgssCentavos: 0, renglonesIncompletos: 1 };

    const resumen = resumirLaboresSinPlanilla([labor, sinIgss], { cuotasPatronales: 1267, prestaciones: 2083 });

    // 20,000 de salario + 1,666 de bonificación + 1,267 de cuotas + 4,166 de prestaciones.
    expect(resumen).toEqual({ labores: 2, incompletas: 1, estimadoCentavos: 27_099 });
  });

  it('sin labores no hay nada que avisar', () => {
    expect(resumirLaboresSinPlanilla([], { cuotasPatronales: 0, prestaciones: 0 }).labores).toBe(0);
  });
});
