import { describe, expect, it } from 'vitest';
import { configuracionesPorRevisar } from './configuraciones-por-revisar';

const claves = (...activos: string[]) => configuracionesPorRevisar(new Set(activos)).flatMap((c) => c.claves);

describe('configuracionesPorRevisar', () => {
  it('no nombra nada de módulos apagados', () => {
    expect(claves('bancos')).toEqual([]);
    expect(claves('cultivos')).toEqual([]);
    expect(claves('planilla')).toEqual(['planilla.aprobacion.misma_persona']);
  });

  it('pide el tope del cobro sin caja solo con Ventas y cobros', () => {
    expect(claves('cuentas-por-cobrar')).toEqual(['cuentas-por-cobrar.cobros.tope_directo']);
  });

  it('pide traer las labores solo con Cultivos y Planilla', () => {
    const textos = (...activos: string[]) => configuracionesPorRevisar(new Set(activos)).map((c) => c.texto);

    expect(textos('planilla').join()).not.toContain('Traer las labores de Cultivos');
    expect(textos('cultivos', 'planilla').join()).toContain('«Traer las labores de Cultivos» en Labores y precios');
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
