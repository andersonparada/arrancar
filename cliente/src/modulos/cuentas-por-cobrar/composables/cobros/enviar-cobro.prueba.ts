import { describe, expect, it } from 'vitest';
import { cobroPorAutorizar } from './enviar-cobro';

describe('lo que se autoriza de un cobro directo', () => {
  it('lleva el cobro tal como se va a registrar, con sus documentos y sin la clave', () => {
    const pedido = cobroPorAutorizar({
      clienteId: 'c',
      forma: 'directo',
      medio: 'cheque',
      monto: '600.00',
      referencia: '45',
      bancoDelCheque: 'Banrural',
      aplicaciones: [{ cargoId: 'f', monto: '600.00' }],
      retenciones: [],
      retencionesNuevas: [],
      claveDeIdempotencia: 'k',
    });
    expect(pedido).toEqual({
      clienteId: 'c',
      monto: '600.00',
      medio: 'cheque',
      fecha: undefined,
      referencia: '45',
      bancoDelCheque: 'Banrural',
      documentos: [{ cargoId: 'f', monto: '600.00' }],
    });
  });
});
