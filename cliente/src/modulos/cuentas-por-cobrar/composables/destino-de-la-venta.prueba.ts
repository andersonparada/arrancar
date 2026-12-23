import { describe, expect, it } from 'vitest';
import { enlaceDelDocumento, notaDelDocumento, textoDelDestino } from './destino-de-la-venta';

const documento = {
  documentoId: 'd1',
  clase: 'ajuste' as const,
  numero: 12,
  estado: 'vigente' as const,
  ajusteId: 'a1',
  requiereFactura: false,
};

describe('destino de la mercadería en la ficha de la venta', () => {
  it('dice qué pasó y la causa', () => {
    expect(textoDelDestino({ destinoDeLaMercaderia: null, causaDelDestino: null })).toBeNull();
    expect(textoDelDestino({ destinoDeLaMercaderia: 'volvio', causaDelDestino: null })).toBe('Volvió a la existencia');
    expect(textoDelDestino({ destinoDeLaMercaderia: 'salida_especial', causaDelDestino: 'donacion' })).toBe(
      'No volvió: salida especial. Se regaló o fue cortesía',
    );
  });

  it('lleva al ajuste o a la salida especial con su permiso', () => {
    expect(enlaceDelDocumento(documento)).toMatchObject({
      permiso: 'inventarios.ajustes.ver',
      ruta: { params: { ajusteId: 'a1' } },
    });
    const especial = { ...documento, clase: 'salida_especial' as const, ajusteId: null, estado: 'anulado' as const };
    expect(enlaceDelDocumento(especial).texto).toBe('Salida especial n.º 12 de Inventarios (anulado)');
  });

  it('un documento anulado no pide factura: dice que se anuló después', () => {
    expect(notaDelDocumento({ ...documento, requiereFactura: true })).toBe('Requiere factura');
    expect(notaDelDocumento({ ...documento, requiereFactura: true, estado: 'anulado' })).toBe(
      'Se anuló después en Inventarios',
    );
    expect(notaDelDocumento(documento)).toBeNull();
  });
});
