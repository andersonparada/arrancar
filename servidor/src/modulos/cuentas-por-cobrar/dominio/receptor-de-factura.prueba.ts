import { describe, expect, it } from 'vitest';
import {
  exigirIdentificacion,
  IdentificacionDelClienteObligatoria,
  receptorDeLaVenta,
  type FichaParaLaFactura,
} from './receptor-de-factura.js';

const ficha = (cambios: Partial<FichaParaLaFactura> = {}): FichaParaLaFactura => ({
  nombre: 'Juan Pérez',
  razonSocial: null,
  nit: null,
  dpi: null,
  correo: null,
  ...cambios,
});

describe('a nombre de quién sale la factura', () => {
  it('sin ficha, a consumidor final con el nombre escrito o el genérico', () => {
    expect(receptorDeLaVenta(null, ' Doña Marta ')).toEqual({
      clase: 'cf',
      identificacion: 'CF',
      nombre: 'Doña Marta',
    });
    expect(receptorDeLaVenta(null, null).nombre).toBe('Consumidor Final');
  });

  it('con ficha, su NIT y si no su CUI, con la razón social', () => {
    expect(receptorDeLaVenta(ficha({ nit: '576937-K', razonSocial: 'Molino' }), 'Otro')).toEqual({
      clase: 'nit',
      identificacion: '576937K',
      nombre: 'Molino',
    });
    expect(receptorDeLaVenta(ficha({ nit: 'CF', dpi: '1234 56789 0101' }), null)).toMatchObject({
      clase: 'cui',
      identificacion: '1234567890101',
    });
    expect(receptorDeLaVenta(ficha(), null)).toMatchObject({ clase: 'cf', nombre: 'Juan Pérez' });
  });

  it('solo rechaza el consumidor final si la empresa obliga a identificar', () => {
    const anonimo = receptorDeLaVenta(null, null);

    expect(() => exigirIdentificacion(anonimo, 'sugerir')).not.toThrow();
    expect(() => exigirIdentificacion(anonimo, 'obligar')).toThrow(IdentificacionDelClienteObligatoria);
    expect(() => exigirIdentificacion(receptorDeLaVenta(ficha({ nit: '576937K' }), null), 'obligar')).not.toThrow();
  });
});
