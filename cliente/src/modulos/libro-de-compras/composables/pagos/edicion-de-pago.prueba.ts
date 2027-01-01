import { describe, expect, it } from 'vitest';
import {
  cuerpoDeAclarar,
  datosDelPago,
  edicionDePagoVacia,
  edicionDesdeRespuesta,
  pendientesDelDinero,
  pendientesDelPago,
  respuestaDelDinero,
  respuestaDePago,
} from './edicion-de-pago';

const pagada = (cambios = {}) => edicionDePagoVacia({ situacion: 'pagada', forma: 'efectivo', ...cambios });

describe('¿Ya se pagó?', () => {
  it('sin contestar no manda nada y lo dice', () => {
    expect(respuestaDePago(edicionDePagoVacia())).toBeNull();
    expect(pendientesDelPago(edicionDePagoVacia(), { conBancos: false })).toEqual(['contestar si ya se pagó']);
  });

  it('«Todavía no» no pide nada más', () => {
    const edicion = edicionDePagoVacia({ situacion: 'pendiente' });
    expect(respuestaDePago(edicion)).toEqual({ situacion: 'pendiente' });
    expect(pendientesDelPago(edicion, { conBancos: true })).toEqual([]);
  });

  it('pagada pide la forma; con Bancos, además el movimiento', () => {
    expect(pendientesDelPago(pagada({ forma: null }), { conBancos: false })).toEqual(['decir con qué se pagó']);
    const conBanco = pagada({ forma: 'banco' });
    expect(pendientesDelPago(conBanco, { conBancos: true })).toEqual(['elegir el cheque o la transferencia']);
    expect(pendientesDelPago(conBanco, { conBancos: false })).toEqual([]);
  });

  it('solo manda lo que aplica a la forma, y la fecha vacía como nula', () => {
    const datos = datosDelPago(pagada({ movimientoBancarioId: 'm', medioDelTercero: 'banco' }));
    expect(datos).toMatchObject({ forma: 'efectivo', fecha: null, movimientoBancarioId: null, medioDelTercero: null });
  });
});

describe('las retenciones que no se practicaron', () => {
  it('con una sola basta decir que no se le retuvo, y pide quién la paga', () => {
    const edicion = pagada({ noRetuve: true });
    expect(datosDelPago(edicion, ['iva']).sinRetener).toEqual(['iva']);
    expect(pendientesDelPago(edicion, { conBancos: false, retenidos: ['iva'] })).toEqual([
      'decir quién paga lo que no se retuvo',
    ]);
  });

  it('con dos hay que marcar cuál', () => {
    const edicion = pagada({ noRetuve: true, tratoDeLaRetencion: 'absorbida' });
    expect(pendientesDelPago(edicion, { conBancos: false, retenidos: ['iva', 'isr'] })).toEqual([
      'marcar qué no le retuvo',
    ]);
  });

  it('si sí se retuvo no manda trato', () => {
    const datos = datosDelPago(pagada({ tratoDeLaRetencion: 'por_cobrar' }), ['iva']);
    expect(datos.tratoDeLaRetencion).toBeNull();
  });
});

describe('aclarar y lo ya contestado', () => {
  it('«Mi contador ya hizo la partida» viaja con su motivo', () => {
    const cuerpo = cuerpoDeAclarar(edicionDePagoVacia({ forma: 'contador' }), ' Partida 45 ');
    expect(cuerpo).toMatchObject({ forma: 'contador', motivo: 'Partida 45' });
  });

  it('el borrador guardado vuelve al formulario', () => {
    const respuesta = respuestaDePago(pagada({ noRetuve: true, tratoDeLaRetencion: 'absorbida' }), ['iva']);
    expect(edicionDesdeRespuesta(respuesta)).toMatchObject({ situacion: 'pagada', noRetuve: true, fecha: '' });
  });
});

describe('¿Qué pasó con ese dinero?', () => {
  it('pide contestar y, si lo devolvieron, cómo', () => {
    const devuelto = { respuesta: 'devuelto' as const, devolucion: edicionDePagoVacia() };
    expect(pendientesDelDinero(devuelto, false)).toEqual(['decir con qué se pagó']);
    expect(respuestaDelDinero(devuelto)).toBeNull();
    expect(respuestaDelDinero({ ...devuelto, respuesta: 'pendiente' })).toEqual({ respuesta: 'pendiente' });
  });
});
