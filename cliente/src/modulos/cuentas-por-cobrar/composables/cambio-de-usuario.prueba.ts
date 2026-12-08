import { describe, expect, it, vi } from 'vitest';
import { entrarConservandoEmpresa, SIN_ACCESO_A_LA_EMPRESA, type ApiDeEntrada } from './cambio-de-usuario';

function apiFalsa(cambioFalla = false): ApiDeEntrada & { llamadas: string[] } {
  const llamadas: string[] = [];
  return {
    llamadas,
    iniciarSesion: async (usuario) => void llamadas.push(`entrar:${usuario}`),
    cambiarEmpresa: async (empresaId) => {
      llamadas.push(`empresa:${empresaId}`);
      if (cambioFalla) throw new Error('404');
    },
    cerrarSesion: async () => void llamadas.push('cerrar'),
  };
}

describe('entrarConservandoEmpresa', () => {
  it('después de entrar vuelve a fijar la empresa en que se vendía', async () => {
    const api = apiFalsa();

    await entrarConservandoEmpresa(api, { usuario: 'ana', contrasena: 'x', empresaId: 'e1' }, vi.fn());

    expect(api.llamadas).toEqual(['entrar:ana', 'empresa:e1']);
  });

  it('sin empresa activa no fija ninguna', async () => {
    const api = apiFalsa();

    await entrarConservandoEmpresa(api, { usuario: 'ana', contrasena: 'x', empresaId: undefined }, vi.fn());

    expect(api.llamadas).toEqual(['entrar:ana']);
  });

  it('si quien entra no tiene acceso a esa empresa, cierra su sesión y lo dice', async () => {
    const api = apiFalsa(true);
    const alRechazar = vi.fn();

    await expect(
      entrarConservandoEmpresa(api, { usuario: 'beto', contrasena: 'x', empresaId: 'e1' }, alRechazar),
    ).rejects.toThrow(SIN_ACCESO_A_LA_EMPRESA);

    expect(api.llamadas).toEqual(['entrar:beto', 'empresa:e1', 'cerrar']);
    expect(alRechazar).toHaveBeenCalledOnce();
  });
});
