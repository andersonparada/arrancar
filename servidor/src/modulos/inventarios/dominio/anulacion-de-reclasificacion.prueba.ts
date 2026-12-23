import { describe, expect, it } from 'vitest';
import { exigirOtroAnulador } from './ajuste.js';
import { avisoAlAnularUnaReclasificacion, quedoDeUnaVentaAnulada } from './anulacion-de-reclasificacion.js';
import { AnularLoPropio } from './errores-de-ajuste.js';

describe('quedoDeUnaVentaAnulada (J-P1)', () => {
  it.each([
    ['ajuste', 'cuentas-por-cobrar', true],
    ['salida_especial', 'cuentas-por-cobrar', true],
    ['salida_por_venta', 'cuentas-por-cobrar', false],
    ['devolucion_de_venta', 'cuentas-por-cobrar', false],
    ['ajuste', 'otro-modulo', false],
    ['ajuste', null, false],
  ] as const)('%s de %s: %s', (clase, moduloDeOrigen, esperado) => {
    expect(quedoDeUnaVentaAnulada({ clase, moduloDeOrigen })).toBe(esperado);
  });

  it('el aviso dice la bodega y la fecha del documento', () => {
    const aviso = avisoAlAnularUnaReclasificacion({ bodega: 'Central', fecha: '2026-12-05' });

    expect(aviso).toContain('existencia en Central');
    expect(aviso).toContain('con fecha 05/12/2026');
  });
});

describe('exigirOtroAnulador', () => {
  const ajuste = { creadoPor: 'ana', aprobadoPor: 'beto', origen: 'manual' as const };

  it('quien lo registró no anula lo que otro aprobó, y en una venta anulada lo dice así', () => {
    expect(() => exigirOtroAnulador({ ajuste, anulador: 'ana', permitido: false })).toThrow('Usted registró');
    const deVenta = { ...ajuste, origen: 'venta_anulada' as const };
    expect(() => exigirOtroAnulador({ ajuste: deVenta, anulador: 'ana', permitido: false })).toThrow(
      'Usted anuló esa venta',
    );
  });

  it('pasan otra persona, la empresa que lo permite y el que registró y aprobó la misma persona', () => {
    expect(() => exigirOtroAnulador({ ajuste, anulador: 'beto', permitido: false })).not.toThrow();
    expect(() => exigirOtroAnulador({ ajuste, anulador: 'ana', permitido: true })).not.toThrow();
    const autoaprobado = { ...ajuste, aprobadoPor: 'ana' };
    expect(() => exigirOtroAnulador({ ajuste: autoaprobado, anulador: 'ana', permitido: false })).not.toThrow();
    expect(() => exigirOtroAnulador({ ajuste, anulador: 'ana', permitido: false })).toThrow(AnularLoPropio);
  });
});
