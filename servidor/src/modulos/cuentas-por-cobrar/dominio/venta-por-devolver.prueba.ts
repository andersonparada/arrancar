import { describe, expect, it } from 'vitest';
import { DevolucionConRetencion, DevolucionMayorQueLoPagado } from './errores-de-devolucion-de-venta.js';
import {
  exigirDineroCobrado,
  loCobradoPorDevolver,
  numeroDeDevolucionDeVenta,
  type CuentasDeLoCobrado,
} from './venta-por-devolver.js';

const cuentas = (cambios: Partial<CuentasDeLoCobrado> = {}): CuentasDeLoCobrado => ({
  totalCentavos: 10_000,
  saldoCentavos: 0,
  pagadoCentavos: 0,
  devueltoCentavos: 0,
  retenidoCentavos: 0,
  rebajadoSinDineroCentavos: 0,
  ...cambios,
});

describe('lo que el cliente pagó de una venta', () => {
  it('es lo que no debe, menos lo que bajó sin dinero y lo ya devuelto', () => {
    const cobrado = loCobradoPorDevolver(
      cuentas({
        saldoCentavos: 1_000,
        retenidoCentavos: 500,
        rebajadoSinDineroCentavos: 1_500,
        devueltoCentavos: 2_000,
      }),
    );

    expect(cobrado).toEqual({ disponibleCentavos: 5_000, retenidoCentavos: 500 });
  });

  it('sin cargo cuentan los pagos, y nunca queda negativo', () => {
    const sinCargo = cuentas({ saldoCentavos: null, pagadoCentavos: 4_000, devueltoCentavos: 1_000 });

    expect(loCobradoPorDevolver(sinCargo).disponibleCentavos).toBe(3_000);
    expect(loCobradoPorDevolver({ ...sinCargo, devueltoCentavos: 9_000 }).disponibleCentavos).toBe(0);
  });

  it('no deja que sobre más de lo pagado, y nombra la retención aparte', () => {
    const reparto = { deudaCentavos: 1_000, sobranteCentavos: 2_001 };
    const cobrado = { disponibleCentavos: 2_000, retenidoCentavos: 0 };

    expect(() => exigirDineroCobrado(cobrado, { ...reparto, sobranteCentavos: 2_000 })).not.toThrow();
    expect(() => exigirDineroCobrado(cobrado, reparto)).toThrow(DevolucionMayorQueLoPagado);
    expect(() => exigirDineroCobrado(cobrado, reparto)).toThrow('hasta Q30.00');
    expect(() => exigirDineroCobrado({ ...cobrado, retenidoCentavos: 50 }, reparto)).toThrow(DevolucionConRetencion);
  });
});

describe('número de una devolución de venta', () => {
  it('con numeración corrida (año 0) no lleva el año', () => {
    expect(numeroDeDevolucionDeVenta({ numero: 1, anioDeNumero: 0 })).toBe('DV-1');
    expect(numeroDeDevolucionDeVenta({ numero: 3, anioDeNumero: 2026 })).toBe('DV-3-2026');
  });
});
