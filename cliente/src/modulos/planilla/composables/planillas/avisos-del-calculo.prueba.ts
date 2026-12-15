import { describe, expect, it } from 'vitest';
import type { Planilla } from '../../servicios/planillas.api';
import { avisosDelCalculo } from './avisos-del-calculo';

const resultado = (ajustesDescartados: number, sinRecibo: number) => ({
  planilla: {} as Planilla,
  ajustesDescartados,
  sinRecibo: Array.from({ length: sinRecibo }, (_, i) => ({ trabajadorId: String(i), codigo: `T${i}` })),
});

describe('avisosDelCalculo', () => {
  it('no avisa nada si no se perdió ni faltó nada', () => {
    expect(avisosDelCalculo(resultado(0, 0))).toEqual([]);
  });

  it('avisa los ajustes que se perdieron, en singular y plural', () => {
    expect(avisosDelCalculo(resultado(1, 0))[0]).toContain('1 ajuste hecho a mano');
    expect(avisosDelCalculo(resultado(3, 0))[0]).toContain('3 ajustes hechos a mano');
  });

  it('avisa a quienes quedaron sin recibo', () => {
    expect(avisosDelCalculo(resultado(0, 2))).toEqual([
      '2 personas quedaron sin recibo por no tener nada que pagar en el período.',
    ]);
  });
});
