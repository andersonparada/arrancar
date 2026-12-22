import { describe, expect, it } from 'vitest';
import type { Planilla } from '../../servicios/planillas.api';
import { costoDeLaPlanilla, totalDeRecibos } from './costo-de-planilla';

const planilla = (totales: Partial<Planilla>): Planilla =>
  ({ totalDevengado: null, totalAportes: null, totalProvisiones: null, ...totales }) as Planilla;

describe('costoDeLaPlanilla', () => {
  it('suma lo devengado, los aportes y las provisiones', () => {
    const costo = costoDeLaPlanilla(
      planilla({ totalDevengado: '10000.00', totalAportes: '1267.00', totalProvisiones: '1750.50' }),
    );
    expect(costo).toEqual({ devengado: '10000.00', aportes: '1267.00', provisiones: '1750.50', total: '13017.50' });
  });

  it('el reintegro de descuentos no es costo', () => {
    const totales = { totalDevengado: '10300.00', totalReintegros: '300.00', totalAportes: '1267.00' };
    const costo = costoDeLaPlanilla(planilla({ ...totales, totalProvisiones: '0.00' }));
    expect(costo).toEqual({ devengado: '10000.00', aportes: '1267.00', provisiones: '0.00', total: '11267.00' });
  });

  it('sin permiso de ver montos no hay costo', () => {
    expect(costoDeLaPlanilla(planilla({}))).toBeNull();
  });
});

describe('totalDeRecibos', () => {
  it('suma los netos en centavos', () => {
    expect(totalDeRecibos(['100.10', '200.20'])).toBe('300.30');
  });

  it('si algún neto no se ve, no hay total', () => {
    expect(totalDeRecibos(['100.00', null])).toBeNull();
  });
});
