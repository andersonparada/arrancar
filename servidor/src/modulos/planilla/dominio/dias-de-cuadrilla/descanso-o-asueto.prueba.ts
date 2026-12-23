import { describe, expect, it } from 'vitest';
import { descansoDelDia, seTrabajoEnDescanso } from './descanso-o-asueto.js';

/** La semana empieza el lunes: el 2 de marzo de 2026 es la fecha ancla. */
const semana = { fechaAncla: '2026-03-02', asuetos: [], diasTrabajados: 0 };

describe('asueto o descanso de una persona', () => {
  it('es descanso el último día de su semana y el que sigue a seis trabajados', () => {
    expect(descansoDelDia({ ...semana, fecha: '2026-03-07' })).toBe('no');
    expect(descansoDelDia({ ...semana, fecha: '2026-03-08' })).toBe('si');
    expect(descansoDelDia({ ...semana, fecha: '2026-03-07', diasTrabajados: 6 })).toBe('si');
  });

  it('el medio asueto solo cuenta pasado el medio día', () => {
    const asuetos = [{ fecha: '2026-12-24', medioDia: true }];
    const descanso = descansoDelDia({ ...semana, asuetos, fecha: '2026-12-24' });

    expect(descanso).toBe('mas_de_medio_dia');
    expect(seTrabajoEnDescanso(descanso, 5000)).toBe(false);
    expect(seTrabajoEnDescanso(descanso, 10_000)).toBe(true);
  });
});
