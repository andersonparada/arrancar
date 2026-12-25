import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ManoDeObraDelCiclo } from './mano-de-obra-del-ciclo.js';

const LABOR = {
  laborDelDiaId: 'labor',
  salarialCentavos: 100_000,
  salarialConIgssCentavos: 0,
  bonificacionCentavos: 0,
  renglonesPendientes: 1,
  renglonesIncompletos: 0,
};

const prestaciones = async (porOmision: number | null) => {
  const caso = new ManoDeObraDelCiclo(
    { delCiclo: async () => [LABOR], porOmision: async () => porOmision },
    { obtener: async () => ({ factorDePrestaciones: 3055, factorDeCuotasPatronales: 0 }) as never },
  );
  const estimada = await caso.obtener({} as Operador, { cicloId: 'ciclo', costoRealCentavos: 0 });
  return estimada?.prestaciones;
};

describe('las prestaciones del estimado', () => {
  it('sin porcentaje propio siguen lo que la empresa provisiona', async () => {
    expect(await prestaciones(2083)).toBe('208.30');
  });

  it('quien fijó su porcentaje lo conserva', async () => {
    expect(await prestaciones(null)).toBe('305.50');
  });
});
