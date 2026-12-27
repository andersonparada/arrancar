import { describe, expect, it } from 'vitest';
import { loQuePideCorregido } from './correccion-de-lo-que-pide.js';

const cuota = { forma: 'cuota' as const, cuota: '2100', porcentaje: null, montoTotal: null };

describe('lo que una orden pide, escrito de nuevo', () => {
  it('deja la cuota y el total con dos decimales', () => {
    expect(loQuePideCorregido({ ...cuota, montoTotal: '5000.5' })).toEqual({
      forma: 'cuota',
      cuota: '2100.00',
      porcentaje: null,
      monto_total: '5000.50',
    });
  });

  it('el tope por mes se guarda en la cuota', () => {
    const corregido = loQuePideCorregido({ ...cuota, forma: 'monto_mensual', cuota: '1500' });

    expect(corregido).toMatchObject({ forma: 'monto_mensual', cuota: '1500.00', porcentaje: null });
  });

  it('con porcentaje no queda cuota', () => {
    const corregido = loQuePideCorregido({ ...cuota, forma: 'porcentaje', porcentaje: '35' });

    expect(corregido).toMatchObject({ cuota: null, porcentaje: '35.00' });
  });

  it.each([
    { caso: 'sin cuota', solicitud: { ...cuota, cuota: null } },
    { caso: 'cuota cero', solicitud: { ...cuota, cuota: '0' } },
    { caso: 'un porcentaje de más de 100', solicitud: { ...cuota, forma: 'porcentaje' as const, porcentaje: '101' } },
    { caso: 'un total que no es número', solicitud: { ...cuota, montoTotal: 'mil' } },
  ])('rechaza $caso', ({ solicitud }) => {
    expect(() => loQuePideCorregido(solicitud)).toThrow(
      expect.objectContaining({ codigo: 'cambio_de_la_orden_invalido' }),
    );
  });
});
