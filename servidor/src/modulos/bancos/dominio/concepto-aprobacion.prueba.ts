import { describe, expect, it } from 'vitest';
import { pideAprobacionPorOmision } from './concepto.js';

describe('pideAprobacionPorOmision', () => {
  it('un concepto común pide aprobación', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: null, esCargoBancario: false })).toBe(true);
  });

  it('un cargo del banco no la pide', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: null, esCargoBancario: true })).toBe(false);
  });

  it('un concepto de sistema que nunca se elige a mano no la pide', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: 'sin_clasificar', esCargoBancario: false })).toBe(false);
  });

  it('un reservado por un módulo, que se elige a mano con el módulo apagado, sí la pide', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: 'anticipo_por_liquidar', esCargoBancario: false })).toBe(true);
  });

  it('los pagos de Planilla la piden; su efectivo (de sistema), su devolución y su faltante, no (PL-0b)', () => {
    const pide = (claveDeSistema: string) => pideAprobacionPorOmision({ claveDeSistema, esCargoBancario: false });

    for (const clave of [
      'pago_de_planilla',
      'pago_de_cuotas_igss',
      'pago_de_isr_retenido',
      'pago_de_retencion_a_tercero',
      'anticipo_de_salario',
      'cobro_a_trabajador',
      'reintegro_a_trabajador',
    ]) {
      expect(pide(clave)).toBe(true);
    }
    expect(pide('efectivo_para_planilla')).toBe(false);
    expect(pide('devolucion_de_efectivo_para_planilla')).toBe(false);
    expect(pide('faltante_de_efectivo_de_planilla')).toBe(false);
  });
});
