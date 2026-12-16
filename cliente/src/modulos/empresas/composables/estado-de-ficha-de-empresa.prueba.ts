import { describe, expect, it } from 'vitest';
import { estadoDeFichaDeEmpresa } from './estado-de-ficha-de-empresa';

describe('estadoDeFichaDeEmpresa', () => {
  it('con la empresa a mano, la ficha está lista', () => {
    expect(estadoDeFichaDeEmpresa({ cargando: true, fallo: false, hayEmpresa: true })).toBe('lista');
  });

  it('mientras carga, dice cargando', () => {
    expect(estadoDeFichaDeEmpresa({ cargando: true, fallo: false, hayEmpresa: false })).toBe('cargando');
  });

  it('si la lista falló, no se queda cargando: ofrece reintentar', () => {
    expect(estadoDeFichaDeEmpresa({ cargando: false, fallo: true, hayEmpresa: false })).toBe('fallo');
  });

  it('si cargó y no está, no existe o es de otra empresa', () => {
    expect(estadoDeFichaDeEmpresa({ cargando: false, fallo: false, hayEmpresa: false })).toBe('noEncontrada');
  });
});
