import { describe, expect, it } from 'vitest';
import { estimarManoDeObra, type LaborPendiente } from './mano-de-obra-estimada.js';

const FACTORES = { factorDePrestaciones: 3055, factorDeCuotasPatronales: 1267 };

const labor = (cambios: Partial<LaborPendiente> = {}): LaborPendiente => ({
  laborDelDiaId: 'l',
  salarialCentavos: 88452,
  salarialConIgssCentavos: 88452,
  bonificacionCentavos: 5833,
  renglonesPendientes: 6,
  renglonesIncompletos: 0,
  ...cambios,
});

describe('la mano de obra estimada de una siembra', () => {
  it('caso 33: una semana al mínimo en 2027 con factores 30.55 y 12.67 cuesta Q1,325.14', () => {
    expect(estimarManoDeObra([labor()], FACTORES)).toEqual({
      salarialCentavos: 88452,
      bonificacionCentavos: 5833,
      cuotasPatronalesCentavos: 11207,
      prestacionesCentavos: 27022,
      totalCentavos: 132514,
      faltanCargas: false,
      laboresPendientes: 1,
      laboresIncompletas: 0,
    });
  });

  it('las cuotas patronales son solo de quienes cotizan', () => {
    const sin = estimarManoDeObra([labor({ salarialConIgssCentavos: 0 })], FACTORES);

    expect(sin.cuotasPatronalesCentavos).toBe(0);
    expect(sin.prestacionesCentavos).toBe(27022);
  });

  it('con un factor en cero dice que faltan las cargas', () => {
    expect(estimarManoDeObra([labor()], { ...FACTORES, factorDeCuotasPatronales: 0 }).faltanCargas).toBe(true);
  });

  it('sin precio ni cantidad no hay total: nunca Q0.00', () => {
    const incompleta = labor({
      salarialCentavos: 0,
      salarialConIgssCentavos: 0,
      bonificacionCentavos: 0,
      renglonesIncompletos: 2,
    });

    const estimada = estimarManoDeObra([incompleta], FACTORES);

    expect(estimada).toMatchObject({ totalCentavos: null, laboresIncompletas: 1, laboresPendientes: 1 });
  });
});
