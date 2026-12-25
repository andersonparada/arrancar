import { describe, expect, it, vi } from 'vitest';
import { despuesDeRegistrar, type Salidas } from './despues-de-registrar';

const factura = { tipoDte: 'FACT', serie: ' A ', numero: '12' };
const venta = { id: 'v1', avisos: ['Queda mercadería por descargar.'] };
const salidas = (puede: boolean): Salidas => ({
  puedeVerLaVenta: () => puede,
  abrirLaFicha: vi.fn(),
  seguirAqui: vi.fn(),
});

describe('después de registrar la venta con factura', () => {
  it('quien puede ver ventas va a la ficha', () => {
    const destino = salidas(true);

    despuesDeRegistrar(venta, factura, destino);

    expect(destino.abrirLaFicha).toHaveBeenCalledWith('v1', venta.avisos);
    expect(destino.seguirAqui).not.toHaveBeenCalled();
  });

  it('quien no puede se queda, con la factura y los avisos a la vista', () => {
    const destino = salidas(false);

    despuesDeRegistrar(venta, factura, destino);

    expect(destino.abrirLaFicha).not.toHaveBeenCalled();
    expect(destino.seguirAqui).toHaveBeenCalledWith({ documento: 'FACT A-12', avisos: venta.avisos });
  });
});
