import { describe, expect, it } from 'vitest';
import { pasosParaAnular, type PlanillaQueEstorba } from './pasos-para-anular.js';

const planilla = (cambios: Partial<PlanillaQueEstorba>): PlanillaQueEstorba => ({
  id: 'v',
  numero: 3,
  anio: 2027,
  tipo: 'vacaciones',
  estado: 'aprobada',
  conPagos: false,
  ...cambios,
});

const acciones = (datos: Parameters<typeof pasosParaAnular>[0]) =>
  pasosParaAnular(datos).map((paso) => `${paso.accion}:${paso.planilla?.numero ?? ''}`);

const NADA = { finiquitado: false, aprobadas: [], suya: null, calculadas: [] };

describe('pasos para anular un goce', () => {
  it('sin nada que lo use, se anula ya', () => {
    expect(pasosParaAnular(NADA)).toEqual([]);
  });

  it('pagado y con la ordinaria calculada: pagos, planilla y borrador', () => {
    const datos = {
      ...NADA,
      suya: planilla({ estado: 'pagada' }),
      calculadas: [planilla({ id: 's', numero: 4, tipo: 'ordinaria', estado: 'calculada' })],
    };

    expect(acciones(datos)).toEqual(['anular_pagos:3', 'anular_planilla:3', 'volver_a_borrador:4']);
  });

  it('aprobada con pagos parciales también pide anularlos, y la suya calculada solo vuelve a borrador', () => {
    expect(acciones({ ...NADA, suya: planilla({ conPagos: true }) })).toEqual(['anular_pagos:3', 'anular_planilla:3']);
    expect(acciones({ ...NADA, suya: planilla({ estado: 'calculada' }) })).toEqual(['volver_a_borrador:3']);
  });

  it('las aprobadas van antes que la suya, el finiquito primero y ninguna se repite', () => {
    const otra = planilla({ id: 'o', numero: 5, tipo: 'ordinaria' });
    const datos = { finiquitado: true, aprobadas: [otra, otra], suya: planilla({}), calculadas: [] };

    expect(acciones(datos)).toEqual(['anular_finiquito:', 'anular_planilla:5', 'anular_planilla:3']);
  });
});
