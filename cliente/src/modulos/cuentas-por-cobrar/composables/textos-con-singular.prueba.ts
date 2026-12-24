import { describe, expect, it } from 'vitest';
import { productosEnLaVenta } from './edicion-de-venta';
import { textoDeClientesEncontrados } from './pagos-en-caja/textos-del-pago';

describe('cuentas con su singular (2F9 y 2C7)', () => {
  it('un cliente encontrado', () => {
    expect(textoDeClientesEncontrados(1)).toBe('1 cliente encontrado');
    expect(textoDeClientesEncontrados(0)).toBe('0 clientes encontrados');
  });

  it('la barra del celular dice productos, no unidades', () => {
    expect(productosEnLaVenta(1)).toBe('1 producto en la venta');
    expect(productosEnLaVenta(2)).toBe('2 productos en la venta');
  });
});
