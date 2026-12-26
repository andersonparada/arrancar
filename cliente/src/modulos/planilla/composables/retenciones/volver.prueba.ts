import { describe, expect, it } from 'vitest';
import { volverDeLaOrden, volverDelPago } from './volver';

describe('a dónde vuelven las fichas', () => {
  it('el pago abierto desde Lo retenido, o sin historia, vuelve a Lo retenido', () => {
    expect(volverDelPago('/planilla/retenciones', true).texto).toBe('Volver a Lo retenido');
    expect(volverDelPago(null, false).texto).toBe('Volver a Lo retenido');
  });

  it('el pago abierto desde la orden vuelve a la orden', () => {
    expect(volverDelPago('/planilla/descuentos/abc/orden', true)).toEqual({
      texto: 'Volver a la orden',
      ruta: '/planilla/descuentos/abc/orden',
    });
  });

  it('a Descuentos solo va quien lo ve', () => {
    expect(volverDelPago('/planilla/descuentos', true).texto).toBe('Volver a Descuentos');
    expect(volverDelPago('/planilla/descuentos', false).texto).toBe('Volver a Lo retenido');
  });

  it('la orden vuelve a Lo retenido si se vino de ahí', () => {
    expect(volverDeLaOrden('/planilla/retenciones').texto).toBe('Volver a Lo retenido');
    expect(volverDeLaOrden('/planilla/descuentos').texto).toBe('Volver a Descuentos');
  });
});
