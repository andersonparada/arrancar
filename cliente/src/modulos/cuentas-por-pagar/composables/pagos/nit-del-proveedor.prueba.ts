import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { opcionesDeProveedores } from './opciones-del-pago';

describe('el NIT en el selector de Nuevo pago (2C4)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('sale con su guion, como en el comprobante', () => {
    const proveedor = {
      proveedorId: 'p',
      nombre: 'Distribuidora',
      nit: '99999000118',
      porPagar: '100.00',
      disponible: '100.00',
      monedas: [],
      contrasenas: 0,
    };

    expect(opcionesDeProveedores([proveedor])[0]!.texto).toContain('NIT 9999900011-8');
  });
});
