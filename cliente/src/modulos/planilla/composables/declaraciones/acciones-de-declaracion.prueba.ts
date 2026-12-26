import { describe, expect, it } from 'vitest';
import {
  accionesDeLaDeclaracion,
  accionesDelIsr,
  veSoloUnaParte,
  type PermisosDeDeclaraciones,
} from './acciones-de-declaracion';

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
    expect(accionesDeLaDeclaracion({ estado: 'preparada', cifrasOcultas: false }, TODO)).toEqual({
      presentar: true,
      pagar: false,
      anular: true,
    });
    expect(accionesDeLaDeclaracion({ estado: 'presentada', cifrasOcultas: false }, TODO)).toEqual({
      presentar: false,
      pagar: true,
      anular: true,
    });
    expect(accionesDeLaDeclaracion({ estado: 'pagada', cifrasOcultas: false }, TODO)).toEqual({
      presentar: false,
      pagar: false,
      anular: true,
    });
    expect(accionesDeLaDeclaracion({ estado: 'anulada', cifrasOcultas: false }, TODO)).toEqual({
      presentar: false,
      pagar: false,
      anular: false,
    });
  });

  it('sin ver montos no hay acciones, porque el servidor las rechazaría', () => {
    const sinMontos = { ...TODO, verMontos: false };
    expect(accionesDeLaDeclaracion({ estado: 'presentada', cifrasOcultas: false }, sinMontos)).toEqual({
      presentar: false,
      pagar: false,
      anular: false,
    });
  });

  it('sin Bancos o sin cuentas visibles no se ofrece pagar', () => {
    const sinBancos = { ...TODO, puedePagarConBancos: false };
    expect(accionesDeLaDeclaracion({ estado: 'presentada', cifrasOcultas: false }, sinBancos).pagar).toBe(false);
    expect(accionesDelIsr({ retenido: '100.00', pago: null, cifrasOcultas: false }, sinBancos).pagar).toBe(false);
  });
});

describe('acciones del ISR del mes', () => {
  it('se paga si hay retenido y todavía no hay pago', () => {
    expect(accionesDelIsr({ retenido: '350.00', pago: null, cifrasOcultas: false }, TODO)).toEqual({
      pagar: true,
      anular: false,
    });
  });

  it('no se ofrece pagar un mes que todavía no termina', () => {
    const avisos = [{ codigo: 'isr_mes_sin_terminar', detalle: '' }];

    expect(accionesDelIsr({ retenido: '350.00', pago: null, cifrasOcultas: false, avisos }, TODO).pagar).toBe(false);
  });

  it('no se paga si no se retuvo nada', () => {
    expect(accionesDelIsr({ retenido: '0.00', pago: null, cifrasOcultas: false }, TODO).pagar).toBe(false);
  });

  it('con pago vigente solo se puede anular', () => {
    const pago = { id: 'p' } as never;
    expect(accionesDelIsr({ retenido: '350.00', pago, cifrasOcultas: false }, TODO)).toEqual({
      pagar: false,
      anular: true,
    });
  });
});

describe('quien ve solo una parte de la empresa', () => {
  it('no puede actuar sobre la declaración ni sobre el ISR, aunque tenga los permisos', () => {
    const sinAcciones = { presentar: false, pagar: false, anular: false };
    for (const estado of ['preparada', 'presentada', 'pagada'] as const) {
      expect(accionesDeLaDeclaracion({ estado, cifrasOcultas: true }, TODO)).toEqual(sinAcciones);
    }
    const isr = { retenido: null, pago: { id: 'p' } as never, cifrasOcultas: true };
    expect(accionesDelIsr(isr, TODO)).toEqual({ pagar: false, anular: false });
  });

  it('se sabe por la nota de los avisos o por las declaraciones recibidas', () => {
    expect(veSoloUnaParte([{ codigo: 'declaraciones_con_alcance_parcial' }], [])).toBe(true);
    expect(veSoloUnaParte([], [{ cifrasOcultas: true }])).toBe(true);
    expect(veSoloUnaParte([{ codigo: 'isr_retenido_pendiente' }], [{ cifrasOcultas: false }])).toBe(false);
  });
});
