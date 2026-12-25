import { describe, expect, it } from 'vitest';
import { datosDeTercero, opcionesDeTercero } from './tercero-del-movimiento';

const terceros = [{ id: 'uno', nombreMostrar: 'Cliente Uno' }];

describe('el tercero de una nota o un cheque (CT-TER-B)', () => {
  it('ofrece no indicarlo, los activos y el ya guardado aunque esté inactivo', () => {
    const textos = opcionesDeTercero(terceros, { id: 'viejo', nombre: 'Cliente Viejo' }).map(({ texto }) => texto);

    expect(textos).toEqual(['Sin indicar', 'Cliente Uno', 'Cliente Viejo']);
    expect(opcionesDeTercero(terceros, { id: 'uno', nombre: 'Cliente Uno' })).toHaveLength(2);
  });

  it('solo se manda si cambió, y nulo si se quitó', () => {
    expect(datosDeTercero({ terceroId: null })).toEqual({});
    expect(datosDeTercero({ terceroId: 'uno', terceroGuardado: 'uno' })).toEqual({});
    expect(datosDeTercero({ terceroId: 'uno', terceroGuardado: null })).toEqual({ terceroId: 'uno' });
    expect(datosDeTercero({ terceroId: null, terceroGuardado: 'uno' })).toEqual({ terceroId: null });
  });
});
