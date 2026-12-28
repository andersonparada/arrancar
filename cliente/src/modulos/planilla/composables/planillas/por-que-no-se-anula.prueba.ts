import { describe, expect, it } from 'vitest';
import type { Pago } from '../../servicios/pagos.tipos';
import type { Planilla } from '../../servicios/planillas.api';
import { pasosParaAnularLaPlanilla } from './por-que-no-se-anula';

const planilla = (estado: string, tipo = 'ordinaria') => ({ estado, tipo }) as Planilla;
const pago = (estado: string) => ({ estado }) as Pago;

describe('por qué una planilla no se puede anular', () => {
  it('pagada, aunque no se vean los pagos, o aprobada con algún pago vigente', () => {
    expect(pasosParaAnularLaPlanilla(planilla('pagada'), null)).toHaveLength(2);
    expect(pasosParaAnularLaPlanilla(planilla('aprobada'), [pago('vigente')])).toHaveLength(2);
  });

  it('sin pagos vigentes no dice nada', () => {
    expect(pasosParaAnularLaPlanilla(planilla('aprobada'), [pago('anulado')])).toEqual([]);
    expect(pasosParaAnularLaPlanilla(planilla('calculada'), null)).toEqual([]);
  });

  it('en una de vacaciones recuerda dónde se anulan los días', () => {
    expect(pasosParaAnularLaPlanilla(planilla('pagada', 'vacaciones'), null)).toHaveLength(3);
  });
});
