import { describe, expect, it } from 'vitest';
import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { queHayQueHacer } from './textos-de-pendientes';

const pendiente = (cambios: Partial<PorAtender>) =>
  ({ tipo: 'por_revisar', causa: 'horas_extra_con_tareas', horas: '2', ...cambios }) as PorAtender;

describe('las horas extra de un día mixto en descanso o asueto', () => {
  it('advierten que no se paguen dos veces', () => {
    expect(queHayQueHacer(pendiente({ enDescanso: true }))).toContain('no las pague otra vez');
  });

  it('en un día común o con otra causa no dicen nada de más', () => {
    expect(queHayQueHacer(pendiente({ enDescanso: false }))).toBe('2 h extra el mismo día de una tarea');
    expect(queHayQueHacer(pendiente({ enDescanso: true, causa: 'descanso_o_asueto' }))).not.toContain('otra vez');
  });
});
