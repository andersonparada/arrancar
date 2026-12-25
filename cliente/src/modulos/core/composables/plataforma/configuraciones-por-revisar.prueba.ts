import { describe, expect, it } from 'vitest';
import { configuracionesPorRevisar } from './configuraciones-por-revisar';

const claves = (...activos: string[]) => configuracionesPorRevisar(new Set(activos)).flatMap((c) => c.claves);

describe('configuracionesPorRevisar', () => {
  it('no nombra nada de módulos apagados', () => {
    expect(claves('bancos')).toEqual([]);
    expect(claves('cultivos')).toEqual([]);
    expect(claves('planilla')).toEqual(['planilla.aprobacion.misma_persona']);
  });

  it('el origen de los jornales pide Cultivos y Planilla', () => {
    expect(claves('cultivos', 'planilla', 'inventarios')).toEqual([
      'cultivos.jornales.origen',
      'cultivos.jornales.origen_desde',
      'planilla.aprobacion.misma_persona',
      'inventarios.ajustes.aprobar_lo_propio',
    ]);
  });
});
