import { describe, expect, it } from 'vitest';
import { subtiposPosibles } from './constancia-de-descuento';
import { edicionNueva, erroresDeDescuento } from './edicion-de-descuento';

describe('corregir de qué es la deuda', () => {
  const edicion = {
    ...edicionNueva({ fecha: '2026-12-01' }),
    id: 'd1',
    clase: 'deuda_con_el_patrono' as const,
    subtipoOriginal: 'prestamo' as const,
    subtipoDeDeuda: 'tienda_o_comisariato' as const,
    montoTotal: '150.00',
    montoTotalOriginal: '200.00',
  };

  it('pide el motivo y no admite cambiar el monto a la vez', () => {
    const errores = erroresDeDescuento(edicion);

    expect(errores).toHaveProperty('motivo');
    expect(errores).toHaveProperty('montoTotal');
  });

  it('desde o hacia daños no se ofrece', () => {
    expect(subtiposPosibles('danos')).toEqual(['danos']);
    expect(subtiposPosibles('prestamo')).toEqual(['prestamo', 'tienda_o_comisariato']);
    expect(subtiposPosibles(null)).toContain('danos');
  });
});
