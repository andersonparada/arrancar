import { describe, expect, it } from 'vitest';
import {
  datosDeSalida,
  edicionDeSalida,
  erroresDeSalida,
  muestraConcepto,
  type PedidoDeSalida,
} from './edicion-de-salida';
import { AYUDA_LARGA_DE_SALDOS_INICIALES, opcionesDeConceptos } from './textos-de-salidas';

const pedido = (cambios: Partial<PedidoDeSalida> = {}): PedidoDeSalida => ({
  pideCausa: false,
  causaPropuesta: null,
  pideConcepto: true,
  conceptoPropuestoId: 'c1',
  conceptos: [{ id: 'c1', nombre: 'Reparaciones' }],
  ...cambios,
});

describe('la salida de la puente', () => {
  it('propone la causa y el concepto', () => {
    const propuesto = pedido({ pideCausa: true, causaPropuesta: 'saldos_iniciales' });
    expect(edicionDeSalida(propuesto)).toEqual({ causa: 'saldos_iniciales', conceptoDeGastoId: 'c1' });
  });

  it('no propone un concepto que ya no se ofrece', () => {
    expect(edicionDeSalida(pedido({ conceptoPropuestoId: 'otro' })).conceptoDeGastoId).toBeNull();
  });

  it('con «ya está en los saldos iniciales» no pide ni manda concepto', () => {
    const conCausa = pedido({ pideCausa: true });
    const edicion = { causa: 'saldos_iniciales' as const, conceptoDeGastoId: 'c1' };
    expect(muestraConcepto(conCausa, edicion)).toBe(false);
    expect(erroresDeSalida(conCausa, { ...edicion, conceptoDeGastoId: null })).toEqual({});
    expect(datosDeSalida(conCausa, edicion)).toEqual({ causa: 'saldos_iniciales' });
  });

  it('pide lo que falta', () => {
    const errores = erroresDeSalida(pedido({ pideCausa: true }), { causa: null, conceptoDeGastoId: null });
    expect(Object.keys(errores)).toEqual(['causa', 'conceptoDeGastoId']);
  });

  it('sin Contabilidad no manda nada', () => {
    const libre = pedido({ pideConcepto: false });
    expect(datosDeSalida(libre, { causa: null, conceptoDeGastoId: 'c1' })).toEqual({});
  });

  it('ordena los conceptos por nombre', () => {
    const opciones = opcionesDeConceptos([
      { id: '2', nombre: 'Útiles' },
      { id: '1', nombre: 'Aseo' },
    ]);
    expect(opciones.map(({ texto }) => texto)).toEqual(['Aseo', 'Útiles']);
  });
});

describe('la ayuda larga de la apertura por regularizar', () => {
  it('dice cómo saldar la nota de crédito anulada que se aplicó antes del inicio contable', () => {
    const ayuda = AYUDA_LARGA_DE_SALDOS_INICIALES.join(' ');

    expect(ayuda).toContain('nota de crédito que había aplicado antes del inicio contable');
    expect(ayuda).toContain('contra ajustes de ejercicios anteriores.');
  });
});
