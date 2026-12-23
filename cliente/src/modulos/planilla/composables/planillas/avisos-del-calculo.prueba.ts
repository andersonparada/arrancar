import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Planilla } from '../../servicios/planillas.api';
import { avisosDelCalculo } from './avisos-del-calculo';

const resultado = (ajustesDescartados: number, sinRecibo: number) => ({
  planilla: {} as Planilla,
  ajustesDescartados,
  sinRecibo: Array.from({ length: sinRecibo }, (_, i) => ({ trabajadorId: String(i), codigo: `T${i}` })),
});

describe('avisosDelCalculo', () => {
  beforeEach(() => setActivePinia(createPinia()));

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

  it('pide liquidar primero la relación anterior de quien conserva la antigüedad', () => {
    const espera = { trabajadorId: '1', codigo: 'finiquito_relacion_anterior_primero', fecha: '2026-01-31' };

    const avisos = avisosDelCalculo({ ...resultado(0, 0), sinRecibo: [espera] });

    expect(avisos).toEqual(['Liquide primero la relación que terminó el 31/01/2026.']);
  });

  it('dice por qué quedó fuera quien lo trae y no lo cuenta como sin nada que pagar', () => {
    const fuera = { trabajadorId: '1', codigo: 'finiquito_con_reintegro_por_pagar', aviso: 'Ana quedó fuera' };

    expect(avisosDelCalculo({ ...resultado(0, 0), sinRecibo: [fuera] })).toEqual(['Ana quedó fuera']);
  });
});
