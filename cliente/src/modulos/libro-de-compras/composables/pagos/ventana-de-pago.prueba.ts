import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PagoDeCompra } from '../../servicios/pagos.api';
import { abrirVentana, esDevolucion, pendientesDeLaVentana, resumenDeLaVentana } from './ventana-de-pago';

const pago: PagoDeCompra = {
  id: 'p1',
  sentido: 'pago',
  forma: 'efectivo',
  fecha: '2027-01-05',
  monto: '400.00',
  retencionNoPracticada: '20.00',
  tratoDeLaRetencion: 'absorbida',
  movimientoBancarioId: null,
  sinBancarizar: false,
  conDineroGuardado: false,
  observacion: null,
};

describe('la ventana del pago', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('«Corregir» empieza con lo que ya dice el pago', () => {
    const { edicion } = abrirVentana('corregir', pago, [{ impuesto: 'iva', monto: 20 }]);
    expect(edicion).toMatchObject({ forma: 'efectivo', noRetuve: true, sinRetener: ['iva'] });
  });

  it('corregir y quitar piden motivo', () => {
    expect(pendientesDeLaVentana(abrirVentana('quitar', pago, []), false, [])).toEqual(['escribir el motivo']);
  });

  it('dice lo que va a pasar antes de confirmar', () => {
    const resumen = resumenDeLaVentana(abrirVentana('quitar', pago, []), {
      situacion: 'pagada',
      saldo: '0.00',
      pagos: [pago],
    });
    expect(resumen).toContain('400.00');
  });

  it('corregir una devolución pregunta como devolución', () => {
    expect(esDevolucion(abrirVentana('corregir', { ...pago, sentido: 'devolucion' }, []))).toBe(true);
  });
});
