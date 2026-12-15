import { describe, expect, it } from 'vitest';
import type { Planilla } from '../../servicios/planillas.api';
import { aniosDePlanillas, contarPorEstado, filtrarPlanillas, SIN_FILTROS_DE_PLANILLAS } from './filtros-de-planillas';

const planilla = (datos: Partial<Planilla>): Planilla =>
  ({ numero: 1, anio: 2026, hasta: '2026-01-31', ...datos }) as Planilla;

const planillas = [
  planilla({ id: 'a', numero: 1, anio: 2025, hasta: '2025-12-31', grupoDePagoId: 'g1', estado: 'aprobada' }),
  planilla({ id: 'b', numero: 2, anio: 2026, hasta: '2026-02-28', grupoDePagoId: 'g1', estado: 'borrador' }),
  planilla({ id: 'c', numero: 1, anio: 2026, hasta: '2026-01-31', grupoDePagoId: 'g2', estado: 'calculada' }),
];

describe('filtrarPlanillas', () => {
  it('sin filtros devuelve todas, de la más reciente a la más antigua', () => {
    expect(filtrarPlanillas(planillas, SIN_FILTROS_DE_PLANILLAS).map((p) => p.id)).toEqual(['b', 'c', 'a']);
  });

  it('combina grupo, estado y año', () => {
    expect(filtrarPlanillas(planillas, { grupoDePagoId: 'g1', estado: null, anio: 2026 }).map((p) => p.id)).toEqual([
      'b',
    ]);
    expect(
      filtrarPlanillas(planillas, { grupoDePagoId: null, estado: 'calculada', anio: null }).map((p) => p.id),
    ).toEqual(['c']);
  });
});

describe('años y conteos', () => {
  it('lista los años sin repetir, el más reciente primero', () => {
    expect(aniosDePlanillas(planillas)).toEqual([2026, 2025]);
  });

  it('cuenta por estado', () => {
    expect(contarPorEstado(planillas)).toEqual({ aprobada: 1, borrador: 1, calculada: 1 });
  });
});
