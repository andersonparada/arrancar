import { describe, expect, it } from 'vitest';
import { moduloPlanilla } from './modulo.js';

describe('planilla: recursos sensibles de la auditoría', () => {
  it('los puestos exigen planilla.montos.ver para ver su estado anterior', () => {
    expect(moduloPlanilla.recursosSensibles).toContainEqual({
      recurso: 'planilla.puestos',
      permisoParaVer: 'planilla.montos.ver',
    });
  });

  it('los trabajadores exigen planilla.montos.ver: su rastro lleva salarios y valores (S15)', () => {
    expect(moduloPlanilla.recursosSensibles).toContainEqual({
      recurso: 'planilla.trabajadores',
      permisoParaVer: 'planilla.montos.ver',
    });
  });
});
