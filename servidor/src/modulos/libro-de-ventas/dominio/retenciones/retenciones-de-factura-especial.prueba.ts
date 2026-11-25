import { describe, expect, it } from 'vitest';
import { configuracionPorOmision } from '../../pruebas/dobles-de-retenciones.soporte.js';
import { retencionesDeFacturaEspecial } from './retenciones-de-factura-especial.js';

const totales = (total: number, iva: number) => ({
  total,
  iva,
  gravadoBienes: total - iva,
  gravadoServicios: 0,
  exento: 0,
  exportacion: 0,
  otrosImpuestos: 0,
});

describe('retenciones de la factura especial recibida', () => {
  it('el comprador retiene el 100 % del IVA y el 5 % de ISR sobre el valor sin IVA', () => {
    const retenciones = retencionesDeFacturaEspecial(totales(1_120_000, 120_000), configuracionPorOmision());

    expect(retenciones).toEqual([
      { regla: 'iva_factura_especial', base: 120_000, porcentaje: 10000, monto: 120_000 },
      { regla: 'isr_factura_especial', base: 1_000_000, porcentaje: 500, monto: 50_000 },
    ]);
  });

  it('sin IVA solo queda la de ISR, y una que daría cero centavos no se guarda', () => {
    const sinIva = retencionesDeFacturaEspecial(totales(1_000_000, 0), configuracionPorOmision());

    expect(sinIva.map((retencion) => retencion.regla)).toEqual(['isr_factura_especial']);
    expect(retencionesDeFacturaEspecial(totales(9, 0), configuracionPorOmision())).toEqual([]);
  });
});
