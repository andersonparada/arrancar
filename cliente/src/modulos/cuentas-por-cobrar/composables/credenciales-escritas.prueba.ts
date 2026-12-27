import { describe, expect, it } from 'vitest';
import { faltanEnLasCredenciales } from './credenciales-escritas';

describe('las credenciales de quien autoriza', () => {
  it('vacías marcan los dos campos', () => {
    expect(Object.keys(faltanEnLasCredenciales({ usuario: '  ', contrasena: '' }))).toEqual(['usuario', 'contrasena']);
  });

  it('completas no marcan nada', () => {
    expect(faltanEnLasCredenciales({ usuario: 'ana', contrasena: 'x' })).toEqual({});
  });
});
