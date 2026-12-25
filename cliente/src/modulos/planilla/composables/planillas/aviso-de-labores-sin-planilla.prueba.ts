import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { avisoDeLaboresSinPlanilla } from './aviso-de-labores-sin-planilla';

const base = { hasta: '2026-11-30', labores: 3, incompletas: 0, estimado: '1234.00' };

describe('el aviso de labores sin planilla', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice cuántas son, hasta cuándo y cuánto costarían', () => {
    const [aviso] = avisoDeLaboresSinPlanilla(base);

    expect(aviso?.mensaje).toContain('Hay 3 labores anotadas hasta el 30/11/2026 sin planilla aprobada (unos Q');
    expect(aviso?.mensaje).toContain('1,234.00 con cargas, por confirmar)');
  });

  it('sin montos no los dice, y avisa lo que no tiene precio', () => {
    const [aviso] = avisoDeLaboresSinPlanilla({ ...base, labores: 1, incompletas: 1, estimado: null });

    expect(aviso?.mensaje).toContain('1 labor anotada');
    expect(aviso?.mensaje).not.toContain('Q');
    expect(aviso?.mensaje).toContain('falta el precio o la cantidad');
  });

  it('sin labores no avisa', () => {
    expect(avisoDeLaboresSinPlanilla({ ...base, labores: 0 })).toEqual([]);
  });
});
