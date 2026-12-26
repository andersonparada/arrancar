import { describe, expect, it } from 'vitest';
import { AYUDA_PLANILLA, vacioDeDescuentos, vacioDeRetenciones } from './ayuda';

describe('estados vacíos sin permiso de ver embargos', () => {
  it('no afirman que no hay nada', () => {
    expect(vacioDeDescuentos(false).titulo).toBe('No hay descuentos que usted pueda ver');
    expect(vacioDeRetenciones(false).titulo).toContain('que usted pueda ver');
  });

  it('con el permiso dicen lo de siempre', () => {
    expect(vacioDeDescuentos(true).titulo).toBe('Todavía no hay descuentos');
    expect(vacioDeRetenciones(true).titulo).toBe('No hay nada por entregar aquí');
  });

  it('la ayuda de lo retenido no pasa de seis pasos', () => {
    expect(AYUDA_PLANILLA.retenciones.pasos.length).toBeLessThanOrEqual(6);
  });
});
