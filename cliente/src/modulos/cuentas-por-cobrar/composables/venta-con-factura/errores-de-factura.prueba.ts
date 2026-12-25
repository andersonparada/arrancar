import { describe, expect, it } from 'vitest';
import { repartirErrores } from './errores-de-factura';

describe('los errores del servidor en la venta con factura', () => {
  it('marca el campo de la factura y el del renglón que se mandó en ese lugar, y los nombra', () => {
    const errores = repartirErrores(
      [
        { campo: 'autorizacion', mensaje: 'No es válida.' },
        { campo: 'lineas.1.descuento.valor', mensaje: 'Máximo 2 decimales.' },
        { campo: 'pagos.0.referencia', mensaje: 'Muy larga.' },
      ],
      [4, 7],
    );

    expect(errores.datos.autorizacion).toBe('No es válida.');
    expect(errores.lineas).toEqual({ 7: { 'descuento.valor': 'Máximo 2 decimales.' } });
    expect(errores.resumen).toBe(
      'Autorización: No es válida. · Renglón 2, descuento: Máximo 2 decimales. · Pago 1: Muy larga.',
    );
  });

  it('lo que no tiene nombre igual se lee', () => {
    expect(repartirErrores([{ campo: 'otroDato', mensaje: 'Falta.' }], []).resumen).toBe('Falta.');
  });
});
