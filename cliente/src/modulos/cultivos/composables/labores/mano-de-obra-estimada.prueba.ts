import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CostosDelCiclo, ManoDeObraEstimada } from '../../servicios/labores.api';
import { avisosDeLoEstimado, desgloseDeLoEstimado, tresCifras } from './mano-de-obra-estimada';

const costos: CostosDelCiclo = {
  cicloId: 'c',
  costoReal: '100.00',
  pasoABodega: '0.00',
  quedaEnElCiclo: '100.00',
  filas: [],
};
const estimada: ManoDeObraEstimada = {
  salarial: '80.00',
  bonificacion: '10.00',
  cuotasPatronales: '5.00',
  prestaciones: '15.00',
  total: '110.00',
  totalConLoEstimado: '210.00',
  faltanCargas: false,
  laboresPendientes: 2,
  laboresIncompletas: 0,
};

describe('las tres cifras del costo de la siembra', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('nunca mezcla lo registrado con lo estimado', () => {
    const [registrado, mano, total] = tresCifras(costos, estimada);

    expect(registrado!.valor).toContain('100.00');
    expect(mano!.valor).toContain('110.00');
    expect(total!.valor).toContain('210.00');
  });

  it('sin con qué estimar no dice Q0.00', () => {
    const [, mano, total] = tresCifras(costos, { ...estimada, total: null, totalConLoEstimado: null });

    expect([mano!.valor, total!.valor]).toEqual(['Sin calcular', 'Sin calcular']);
  });

  it('sin con qué estimar, el desglose tampoco dice Q0.00', () => {
    const sinNada = { salarial: '0.00', bonificacion: '0.00', cuotasPatronales: '0.00', prestaciones: '0.00' };
    const partes = desgloseDeLoEstimado({ ...estimada, ...sinNada, total: null, totalConLoEstimado: null });

    expect(partes.map(({ valor }) => valor).filter((valor) => valor.includes('0.00'))).toEqual([]);
  });

  it('dice qué falta para confiar en la cifra', () => {
    const dos =
      'La mano de obra de 2 labores de El día de la cuadrilla sale aquí como estimada. Si ya se pagaron se ve en Planilla.';
    expect(avisosDeLoEstimado(estimada)).toEqual([dos]);
    expect(avisosDeLoEstimado({ ...estimada, laboresPendientes: 1 })).toEqual([
      'La mano de obra de 1 labor de El día de la cuadrilla sale aquí como estimada. Si ya se pagó se ve en Planilla.',
    ]);
    expect(avisosDeLoEstimado({ ...estimada, faltanCargas: true, laboresIncompletas: 1 })).toEqual([
      dos,
      'Faltan precios o cantidades en 1 labor.',
      'Faltan los porcentajes de cuotas patronales y prestaciones: póngalos en la configuración de Cultivos.',
      'Todavía no sirve para sacar un costo por unidad.',
    ]);
  });

  it('si las prestaciones ya se estiman solas, nombra solo las cuotas', () => {
    const avisos = avisosDeLoEstimado({ ...estimada, cuotasPatronales: '0.00', faltanCargas: true });

    expect(avisos[1]).toBe('Falta el porcentaje de cuotas patronales: póngalo en la configuración de Cultivos.');
  });
});
