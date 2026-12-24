import { describe, expect, it } from 'vitest';
import type { ContextoDeSesion } from '../../../compartido/aplicacion/contexto-de-sesion.js';
import { CambiarEmpresaActiva } from './cambiar-empresa-activa.js';

type Dependencias = ConstructorParameters<typeof CambiarEmpresaActiva>[0];

async function entrar(esSuperacceso: boolean): Promise<string[]> {
  const anotadas: string[] = [];
  const caso = new CambiarEmpresaActiva({
    sesiones: { fijarEmpresaActiva: async () => undefined },
    empresas: { esMiembro: async () => true },
    resolutor: { resolver: async () => ({}) },
    bitacora: { registrarEntrada: async ({ empresaId }: { empresaId: string }) => void anotadas.push(empresaId) },
  } as unknown as Dependencias);
  const contexto = { sesionId: 's', usuario: { id: 'u', esSuperacceso } } as unknown as ContextoDeSesion;
  await caso.ejecutar(contexto, { empresaId: 'e', direccionIp: null });
  return anotadas;
}

describe('cambiar la empresa activa', () => {
  it('anota la entrada de soporte aunque sea miembro de la empresa', async () => {
    await expect(entrar(true)).resolves.toEqual(['e']);
  });

  it('si la bitácora falla, soporte no queda dentro de la empresa', async () => {
    const fijadas: string[] = [];
    const caso = new CambiarEmpresaActiva({
      sesiones: { fijarEmpresaActiva: async (_sesion: string, empresa: string) => void fijadas.push(empresa) },
      resolutor: { resolver: async () => ({}) },
      bitacora: { registrarEntrada: () => Promise.reject(new Error('sin bitácora')) },
    } as unknown as Dependencias);
    const contexto = { sesionId: 's', usuario: { id: 'u', esSuperacceso: true } } as unknown as ContextoDeSesion;

    await expect(caso.ejecutar(contexto, { empresaId: 'e', direccionIp: null })).rejects.toThrow('sin bitácora');

    expect(fijadas).toEqual([]);
  });

  it('no anota la de un usuario de la empresa', async () => {
    await expect(entrar(false)).resolves.toEqual([]);
  });
});
