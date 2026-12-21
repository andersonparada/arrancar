import { describe, expect, it } from 'vitest';
import {
  devengosDelPeriodoCerrado,
  periodoCerradoConElDevengoPropio,
  repartirDevengosEnPeriodos,
} from './periodo-cerrado-de-provisiones.js';
import type { MovimientoDeLaPlanilla } from './reparto-de-provisiones.js';

const devengo = (montoCentavos: number, tipo: MovimientoDeLaPlanilla['tipo'] = 'bono_14'): MovimientoDeLaPlanilla => ({
  relacionId: 'r1',
  tipo,
  clase: 'devengo',
  montoCentavos,
  contable: true,
});

describe('repartirDevengosEnPeriodos', () => {
  it('una planilla que cruza el cierre del Bono 14 parte el devengo y fecha la parte cerrada con el 30-06', () => {
    const partes = repartirDevengosEnPeriodos([devengo(7_000)], {
      fechaDeDevengo: '2026-07-03',
      periodo: { desde: '2026-06-27', hasta: '2026-07-03' },
    });

    expect(partes).toEqual([
      expect.objectContaining({ montoCentavos: 4_000, fecha: '2026-06-30' }),
      expect.objectContaining({ montoCentavos: 3_000 }),
    ]);
    expect(partes[1]).not.toHaveProperty('fecha');
  });

  it('una planilla que termina el día del cierre no se parte', () => {
    const partes = repartirDevengosEnPeriodos([devengo(7_000)], {
      fechaDeDevengo: '2026-06-30',
      periodo: { desde: '2026-06-24', hasta: '2026-06-30' },
    });

    expect(partes).toEqual([devengo(7_000)]);
  });

  it('las vacaciones y la indemnización no tienen período de cómputo y no se parten', () => {
    const partes = repartirDevengosEnPeriodos([devengo(7_000, 'vacaciones')], {
      fechaDeDevengo: '2026-07-03',
      periodo: { desde: '2026-06-27', hasta: '2026-07-03' },
    });

    expect(partes).toEqual([devengo(7_000, 'vacaciones')]);
  });
});

describe('el devengo propio del período cerrado', () => {
  it('cuenta lo devengado hasta el cierre y deja fuera lo del período nuevo', () => {
    const partes = repartirDevengosEnPeriodos([devengo(7_000)], {
      fechaDeDevengo: '2026-07-03',
      periodo: { desde: '2026-06-27', hasta: '2026-07-03' },
    });

    expect(devengosDelPeriodoCerrado(partes, '2026-07-03')).toEqual(new Map([['r1|bono_14', 4_000]]));
  });

  it('se suma al saldo y al devengado del período, también si la relación no tenía saldo', () => {
    const periodos = periodoCerradoConElDevengoPropio([], new Map([['r1|bono_14', 4_000]]));

    expect(periodos.get('r1|bono_14')).toEqual({
      relacionId: 'r1',
      tipo: 'bono_14',
      saldoCentavos: 4_000,
      devengadoCentavos: 4_000,
      pagadoCentavos: 0,
    });
  });
});
