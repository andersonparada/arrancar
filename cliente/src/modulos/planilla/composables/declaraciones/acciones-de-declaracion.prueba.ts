import { describe, expect, it } from 'vitest';
import { accionesDeLaDeclaracion, accionesDelIsr, type PermisosDeDeclaraciones } from './acciones-de-declaracion';

const TODO: PermisosDeDeclaraciones = {
  preparar: true,
  presentar: true,
  pagar: true,
  anular: true,
  verMontos: true,
  puedePagarConBancos: true,
};

describe('acciones de la declaración', () => {
  it('sigue el camino preparada, presentada, pagada', () => {
    expect(accionesDeLaDeclaracion({ estado: 'preparada' }, TODO)).toEqual({
      presentar: true,
      pagar: false,
      anular: true,
    });
    expect(accionesDeLaDeclaracion({ estado: 'presentada' }, TODO)).toEqual({
      presentar: false,
      pagar: true,
      anular: true,
    });
    expect(accionesDeLaDeclaracion({ estado: 'pagada' }, TODO)).toEqual({
      presentar: false,
      pagar: false,
      anular: true,
    });
    expect(accionesDeLaDeclaracion({ estado: 'anulada' }, TODO)).toEqual({
      presentar: false,
      pagar: false,
      anular: false,
    });
  });

  it('sin ver montos no hay acciones, porque el servidor las rechazaría', () => {
    const sinMontos = { ...TODO, verMontos: false };
    expect(accionesDeLaDeclaracion({ estado: 'presentada' }, sinMontos)).toEqual({
      presentar: false,
      pagar: false,
      anular: false,
    });
  });

  it('sin Bancos o sin cuentas visibles no se ofrece pagar', () => {
    const sinBancos = { ...TODO, puedePagarConBancos: false };
    expect(accionesDeLaDeclaracion({ estado: 'presentada' }, sinBancos).pagar).toBe(false);
    expect(accionesDelIsr({ retenido: '100.00', pago: null }, sinBancos).pagar).toBe(false);
  });
});

describe('acciones del ISR del mes', () => {
  it('se paga si hay retenido y todavía no hay pago', () => {
    expect(accionesDelIsr({ retenido: '350.00', pago: null }, TODO)).toEqual({ pagar: true, anular: false });
  });

  it('no se paga si no se retuvo nada', () => {
    expect(accionesDelIsr({ retenido: '0.00', pago: null }, TODO).pagar).toBe(false);
  });

  it('con pago vigente solo se puede anular', () => {
    const pago = { id: 'p' } as never;
    expect(accionesDelIsr({ retenido: '350.00', pago }, TODO)).toEqual({ pagar: false, anular: true });
  });
});
