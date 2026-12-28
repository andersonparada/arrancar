import { describe, expect, it } from 'vitest';
import type { VentaPedida } from '../../servicios/ventas.api';
import { otraFacturaSinConfirmar } from './factura-sin-confirmar';

const pendiente = { serie: 'A1', numero: '25' } as unknown as VentaPedida;

describe('la factura sin confirmar', () => {
  it('el formulario vacío tras recargar u otra factura son otra venta', () => {
    expect(otraFacturaSinConfirmar(pendiente, { serie: '', numero: '' })).toContain('A1-25');
    expect(otraFacturaSinConfirmar(pendiente, { serie: 'A1', numero: '26' })).toContain('Comprobar');
  });

  it('la misma serie y número es la misma venta', () => {
    expect(otraFacturaSinConfirmar(pendiente, { serie: ' A1 ', numero: '25' })).toBeNull();
  });
});
