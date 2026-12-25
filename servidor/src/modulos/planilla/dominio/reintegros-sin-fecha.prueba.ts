import { describe, expect, it } from 'vitest';
import { PlanillaConDescuentosPorRevisar, avisosDeReintegrosSinFecha } from './reintegros-sin-fecha.js';

const embargo = [{ trabajadorNombre: 'Berta López', esEmbargo: true }];
const cuota = [{ trabajadorNombre: 'Berta López', esEmbargo: false }];

describe('el reintegro que no cabe en la fecha de la planilla', () => {
  it('nombra a la persona a quien puede ver el descuento', () => {
    expect(avisosDeReintegrosSinFecha([], true)).toEqual([]);
    expect(avisosDeReintegrosSinFecha(embargo, true)[0]?.detalle).toContain('Berta López');
    expect(avisosDeReintegrosSinFecha(cuota, false)[0]?.detalle).toContain('Berta López');
  });

  it('a quien no ve embargos le da un texto sin nombre ni motivo', () => {
    const [aviso] = avisosDeReintegrosSinFecha(embargo, false);

    expect(aviso).toEqual({
      codigo: 'descuentos_por_revisar',
      detalle: 'Hay descuentos por revisar; pida a quien los administra.',
    });
    expect(PlanillaConDescuentosPorRevisar.porReintegros(embargo, false).message).toBe(aviso!.detalle);
  });

  it('al anular dice desde qué fecha se puede, o que todavía no', () => {
    expect(PlanillaConDescuentosPorRevisar.alAnular('2026-02-28').message).toContain('28/02/2026');
    expect(PlanillaConDescuentosPorRevisar.alAnular(null).message).toContain('No se puede anular todavía');
  });
});
