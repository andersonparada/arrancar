import { describe, expect, it } from 'vitest';
import { consultaDe, filtrosDe, periodoDelLote } from './filtros-en-la-direccion';

const HOY = new Date(2026, 5, 15);

describe('los filtros del reporte en la dirección', () => {
  it('sin nada escrito son los de este año y todas las recetas', () => {
    expect(filtrosDe({}, HOY)).toEqual({ periodo: { desde: '2026-01-01', hasta: '2026-06-15' }, recetaId: '' });
  });

  it('se leen y se vuelven a escribir sin la receta vacía', () => {
    const { periodo, recetaId } = filtrosDe({ desde: '2026-02-01', hasta: '2026-02-28', recetaId: 'r1' }, HOY);

    expect(consultaDe(periodo, recetaId)).toEqual({ desde: '2026-02-01', hasta: '2026-02-28', recetaId: 'r1' });
    expect(consultaDe(periodo, '')).not.toHaveProperty('recetaId');
  });

  it('el período de un lote es su año, sin pasarse de hoy', () => {
    expect(periodoDelLote('2026-03-10', HOY)).toEqual({ desde: '2026-01-01', hasta: '2026-06-15' });
    expect(periodoDelLote('2025-03-10', HOY)).toEqual({ desde: '2025-01-01', hasta: '2025-12-31' });
  });
});
