import { describe, expect, it } from 'vitest';
import type { Division } from '../../servicios/divisiones.api';
import { mensajeDeDivision } from './divisiones-del-ciclo';

const division = { cicloNuevoCodigo: 'C-2' } as Division;

describe('mensajeDeDivision', () => {
  it('dice siempre que el origen bajó su presupuesto y que el nuevo lo recibió si se copió', () => {
    const mensaje = mensajeDeDivision(division, true);
    expect(mensaje).toContain('«C-2» creado');
    expect(mensaje).toContain('rebajó');
    expect(mensaje).toContain('El ciclo nuevo recibió esa parte');
  });

  it('con la copia apagada dice que el nuevo nace sin presupuesto, pero el origen igual se rebajó', () => {
    const mensaje = mensajeDeDivision(division, false);
    expect(mensaje).toContain('rebajó');
    expect(mensaje).toContain('nace sin presupuesto');
  });
});
