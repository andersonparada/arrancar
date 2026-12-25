import { describe, expect, it } from 'vitest';
import { SalidaDeProveedor, SalidaInvalida } from './errores-de-salidas.js';
import { exigirSalidaAnulable } from './reglas-de-salida.js';
import { contenidoDeLaSalida } from './salida-de-valores.js';

const datos = { destino: 'proveedor' as const, efectivoCentavos: 100_00, entregadoA: 'Agroservicio' };

describe('salida a un proveedor', () => {
  it('lleva su pago y el motivo es opcional', () => {
    const contenido = contenidoDeLaSalida({ ...datos, pagoDeProveedorId: 'pago' });

    expect(contenido).toMatchObject({ pagoDeProveedorId: 'pago', motivo: null, pagoDePlanillaId: null });
    expect(() => contenidoDeLaSalida(datos)).toThrow(SalidaInvalida);
  });

  it('otro destino no guarda el pago de proveedor', () => {
    const contenido = contenidoDeLaSalida({ ...datos, destino: 'otro', motivo: 'x', pagoDeProveedorId: 'pago' });

    expect(contenido.pagoDeProveedorId).toBeNull();
  });

  it('no se anula desde «Dinero guardado»', () => {
    expect(() => exigirSalidaAnulable({ estado: 'vigente', destino: 'proveedor' })).toThrow(SalidaDeProveedor);
  });
});
