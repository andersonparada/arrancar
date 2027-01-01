import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PagoDeCompra } from '../../servicios/pagos.api';
import {
  abrirVentana,
  esDevolucion,
  exitoDeLaVentana,
  fechaDeLaConsulta,
  pendientesDeLaVentana,
  pideLaSalidaAMano,
  resumenDeLaVentana,
  tituloDeLaVentana,
} from './ventana-de-pago';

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
  conMovimientoGuardado: false,
  observacion: null,
};

describe('la ventana del pago', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('«Corregir» empieza con lo que ya dice el pago', () => {
    const { edicion } = abrirVentana('corregir', pago, { retenciones: [{ impuesto: 'iva', monto: 20 }] });
    expect(edicion).toMatchObject({ forma: 'efectivo', noRetuve: true, sinRetener: ['iva'] });
  });

  it('«Ya se pagó» propone el día de la factura', () => {
    const factura = { retenciones: [], fechaEmision: '2027-01-03' };
    expect(abrirVentana('yaSePago', null, factura).edicion.fecha).toBe('2027-01-03');
  });

  it('corregir y quitar piden motivo', () => {
    expect(pendientesDeLaVentana(abrirVentana('quitar', pago, { retenciones: [] }), { conBancos: false })).toEqual([
      'escribir el motivo',
    ]);
  });

  it('dice lo que va a pasar antes de confirmar', () => {
    const resumen = resumenDeLaVentana(abrirVentana('quitar', pago, { retenciones: [] }), {
      situacion: 'pagada',
      saldo: '0.00',
      pagos: [pago],
    });
    expect(resumen).toContain('400.00');
  });

  it('corregir una devolución pregunta como devolución', () => {
    expect(esDevolucion(abrirVentana('corregir', { ...pago, sentido: 'devolucion' }, { retenciones: [] }))).toBe(true);
  });

  it('un pago con la salida anotada a mano pide confirmar que se anuló antes de corregir', () => {
    const viejo = { ...pago, conDineroGuardado: true, retencionNoPracticada: '0.00' };
    const ventana = { ...abrirVentana('corregir', viejo, { retenciones: [] }), motivo: 'Era otra' };

    expect(pideLaSalidaAMano(ventana, true)).toBe(true);
    expect(pideLaSalidaAMano(ventana, false)).toBe(false);
    expect(pideLaSalidaAMano(abrirVentana('quitar', viejo, { retenciones: [] }), true)).toBe(false);
    expect(pendientesDeLaVentana(ventana, { conBancos: false, conVentas: true })).toEqual([
      'decir si ya anuló la salida que anotó a mano',
    ]);
    const contestada = { ...ventana, salidaAManoAnulada: 'si' as const };
    expect(pendientesDeLaVentana(contestada, { conBancos: false, conVentas: true })).toEqual([]);
  });

  it('al quitar dice que el dinero vuelve, solo si lo movió el sistema', () => {
    const actual = { situacion: 'pagada' as const, saldo: '0.00', pagos: [] };
    const automatico = { ...pago, conDineroGuardado: true, conMovimientoGuardado: true };

    expect(resumenDeLaVentana(abrirVentana('quitar', automatico, { retenciones: [] }), actual)).toContain(
      'vuelven al dinero guardado',
    );
    expect(resumenDeLaVentana(abrirVentana('quitar', pago, { retenciones: [] }), actual)).not.toContain('guardado');
  });
});

describe('la devolución y el día que decide el dinero guardado', () => {
  const devolucion: PagoDeCompra = { ...pago, sentido: 'devolucion' };
  const ventanaDe = (accion: 'corregir' | 'quitar' | 'aclarar', cual: PagoDeCompra) =>
    abrirVentana(accion, cual, { retenciones: [] });

  it('corregir y quitar nombran la devolución', () => {
    expect(tituloDeLaVentana(ventanaDe('corregir', devolucion))).toBe('Corregir la devolución');
    expect(tituloDeLaVentana(ventanaDe('quitar', devolucion))).toBe('Quitar la devolución');
    expect(exitoDeLaVentana(ventanaDe('quitar', devolucion))).toBe('Devolución quitada.');
    expect(tituloDeLaVentana(ventanaDe('quitar', pago))).toBe('Quitar el pago');
  });

  it('al aclarar se consulta con la fecha del pago, no con hoy', () => {
    expect(fechaDeLaConsulta(ventanaDe('aclarar', pago))).toBe('2027-01-05');
    expect(fechaDeLaConsulta(abrirVentana('devolvio', null, { retenciones: [] }))).toBe('');
  });
});
