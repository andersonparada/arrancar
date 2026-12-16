import { describe, expect, it } from 'vitest';
import { sugerenciaDeLaPlanilla } from './sugerencia-de-la-planilla';

describe('sugerenciaDeLaPlanilla', () => {
  it('no dice nada sin planilla ni en una aprobada', () => {
    expect(sugerenciaDeLaPlanilla(null, 0)).toBeNull();
    expect(sugerenciaDeLaPlanilla({ estado: 'aprobada', tipo: 'ordinaria' }, 0)).toBeNull();
  });

  it('en borrador manda a calcular, y en un finiquito explica que no hay días ni horas', () => {
    expect(sugerenciaDeLaPlanilla({ estado: 'borrador', tipo: 'ordinaria' }, 0)).toContain('novedades del período');
    expect(sugerenciaDeLaPlanilla({ estado: 'borrador', tipo: 'finiquito' }, 0)).toContain('relación terminada');
  });

  it('calculada: cuenta los recibos por revisar en singular o plural', () => {
    expect(sugerenciaDeLaPlanilla({ estado: 'calculada', tipo: 'ordinaria' }, 1)).toContain('1 recibo con avisos');
    expect(sugerenciaDeLaPlanilla({ estado: 'calculada', tipo: 'ordinaria' }, 3)).toContain('3 recibos con avisos');
  });

  it('calculada y sin avisos: un finiquito menciona el cómputo y las constancias', () => {
    expect(sugerenciaDeLaPlanilla({ estado: 'calculada', tipo: 'finiquito' }, 0)).toContain('constancias');
    expect(sugerenciaDeLaPlanilla({ estado: 'calculada', tipo: 'ordinaria' }, 0)).toBe(
      'Revise los recibos y apruebe la planilla.',
    );
  });
});
