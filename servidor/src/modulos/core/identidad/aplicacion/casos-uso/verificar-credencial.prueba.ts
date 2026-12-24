import { beforeEach, describe, expect, it } from 'vitest';
import { CredencialIncorrecta, DemasiadosIntentosDeCredencial } from '../../dominio/errores.js';
import type { Usuario } from '../../dominio/usuario.js';
import { LimiteDeIntentosEnMemoria } from '../../infraestructura/limite-de-intentos-en-memoria.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import { VerificarCredencial } from './verificar-credencial.js';

const cifrador: CifradorDeContrasenas = {
  cifrar: async (contrasena) => `hash:${contrasena}`,
  coincide: async (guardado, contrasena) => guardado === `hash:${contrasena}`,
};

function usuarioDe(
  cambios: { activo?: boolean; esSuperacceso?: boolean; debeCambiarContrasena?: boolean } = {},
): Usuario {
  return {
    id: { valor: 'id-de-ana' },
    activo: cambios.activo ?? true,
    esSuperacceso: cambios.esSuperacceso ?? false,
    debeCambiarContrasena: cambios.debeCambiarContrasena ?? false,
    instantanea: () => ({ hashContrasena: 'hash:secreta1' }),
  } as unknown as Usuario;
}

let usuarioGuardado: Usuario | null;
let verificar: VerificarCredencial;

let esDeLaEmpresa: boolean;

const credencial = (
  cambios: {
    usuario?: string;
    contrasena?: string;
    claveDeLimite?: string;
    solicitanteId?: string;
    empresaId?: string;
  } = {},
) => ({
  usuario: 'ana',
  contrasena: 'secreta1',
  claveDeLimite: 'caja-1',
  solicitanteId: 'solicitante-1',
  empresaId: 'empresa-1',
  perteneceALaEmpresa: async () => esDeLaEmpresa,
  ...cambios,
});

const fallar = (
  cambios: { usuario?: string; claveDeLimite?: string; solicitanteId?: string; empresaId?: string } = {},
) => verificar.verificar(credencial({ ...cambios, contrasena: 'mala' })).catch(() => undefined);

beforeEach(() => {
  usuarioGuardado = usuarioDe();
  esDeLaEmpresa = true;
  verificar = new VerificarCredencial({
    usuarios: { buscarPorNombre: async () => usuarioGuardado } as unknown as RepositorioUsuarios,
    cifrador,
    limite: new LimiteDeIntentosEnMemoria({ maximo: 3, ventanaEnSegundos: 600 }),
    limiteGlobal: new LimiteDeIntentosEnMemoria({ maximo: 6, ventanaEnSegundos: 3600 }),
  });
});

describe('VerificarCredencial (A-13)', () => {
  it('devuelve el id del usuario cuando el nombre y la contraseña coinciden', async () => {
    await expect(verificar.verificar(credencial())).resolves.toBe('id-de-ana');
  });

  it('una contraseña mala, un usuario que no existe y un nombre inválido responden igual', async () => {
    const malaContrasena = verificar.verificar(credencial({ contrasena: 'otra' }));
    usuarioGuardado = null;
    const noExiste = verificar.verificar(credencial({ claveDeLimite: 'caja-2' }));
    const invalido = verificar.verificar(credencial({ usuario: 'a1!', claveDeLimite: 'caja-3' }));

    for (const intento of [malaContrasena, noExiste, invalido]) {
      await expect(intento).rejects.toBeInstanceOf(CredencialIncorrecta);
    }
  });

  it('un usuario inactivo o de soporte no puede autorizar', async () => {
    usuarioGuardado = usuarioDe({ activo: false });
    await expect(verificar.verificar(credencial())).rejects.toBeInstanceOf(CredencialIncorrecta);
    usuarioGuardado = usuarioDe({ esSuperacceso: true });
    await expect(verificar.verificar(credencial({ claveDeLimite: 'caja-2' }))).rejects.toBeInstanceOf(
      CredencialIncorrecta,
    );
  });

  it('una contraseña temporal no sirve para autorizar: la conoce quien la puso (SOP-1c)', async () => {
    usuarioGuardado = usuarioDe({ debeCambiarContrasena: true });

    await expect(verificar.verificar(credencial())).rejects.toBeInstanceOf(CredencialIncorrecta);
  });

  it('tras tres fallos bloquea al usuario en esa caja, incluso con la contraseña buena', async () => {
    for (let i = 0; i < 3; i++) await fallar();

    const bloqueado = verificar.verificar(credencial());

    await expect(bloqueado).rejects.toBeInstanceOf(DemasiadosIntentosDeCredencial);
    await expect(bloqueado).rejects.toMatchObject({ reintentarEnSegundos: 600 });
  });

  it('el bloqueo es por caja y por usuario: otra caja y otro usuario siguen libres', async () => {
    for (let i = 0; i < 3; i++) await fallar();

    await expect(verificar.verificar(credencial({ claveDeLimite: 'caja-2' }))).resolves.toBe('id-de-ana');
    await expect(verificar.verificar(credencial({ usuario: 'beto' }))).resolves.toBe('id-de-ana');
  });

  it('un acierto olvida los fallos anteriores', async () => {
    for (let i = 0; i < 2; i++) await fallar();
    await verificar.verificar(credencial());

    for (let i = 0; i < 2; i++) await fallar();

    await expect(verificar.verificar(credencial())).resolves.toBe('id-de-ana');
  });

  it('ignora mayúsculas y espacios del nombre al contar los intentos', async () => {
    for (const usuario of ['ANA', ' ana ', 'Ana']) await fallar({ usuario });

    await expect(verificar.verificar(credencial())).rejects.toBeInstanceOf(DemasiadosIntentosDeCredencial);
  });

  it('quien no trabaja en la empresa responde igual que una contraseña mala y cuenta como fallo (CWE-204)', async () => {
    esDeLaEmpresa = false;
    const forastero = verificar.verificar(credencial());
    await expect(forastero).rejects.toBeInstanceOf(CredencialIncorrecta);
    await expect(forastero).rejects.toMatchObject({ codigo: 'credencial_incorrecta' });

    for (let i = 0; i < 2; i++) await fallar();

    await expect(verificar.verificar(credencial())).rejects.toBeInstanceOf(DemasiadosIntentosDeCredencial);
  });

  it('rotar de caja no da más intentos: el usuario tiene un tope global', async () => {
    for (let i = 0; i < 6; i++) await fallar({ claveDeLimite: `caja-${i}`, solicitanteId: `otro-${i}` });

    await expect(verificar.verificar(credencial({ claveDeLimite: 'caja-nueva' }))).rejects.toBeInstanceOf(
      DemasiadosIntentosDeCredencial,
    );
  });

  it('los fallos pedidos desde otra empresa no bloquean al usuario en la mía (CWE-645)', async () => {
    for (let i = 0; i < 6; i++)
      await fallar({ empresaId: 'empresa-B', claveDeLimite: `caja-${i}`, solicitanteId: `x-${i}` });

    await expect(verificar.verificar(credencial({ claveDeLimite: 'caja-nueva' }))).resolves.toBe('id-de-ana');
  });

  it('el solicitante tiene su propio tope, sin importar el usuario ni la caja', async () => {
    for (let i = 0; i < 6; i++) await fallar({ usuario: `u${'abcdef'[i]}`, claveDeLimite: `caja-${i}` });

    await expect(
      verificar.verificar(credencial({ usuario: 'ana', claveDeLimite: 'caja-nueva' })),
    ).rejects.toBeInstanceOf(DemasiadosIntentosDeCredencial);
  });

  it('un acierto no borra los fallos globales del usuario', async () => {
    for (let i = 0; i < 5; i++) await fallar({ claveDeLimite: `caja-${i}`, solicitanteId: `otro-${i}` });
    await verificar.verificar(credencial({ claveDeLimite: 'caja-x', solicitanteId: 'otro-x' }));
    await verificar.verificar(credencial({ claveDeLimite: 'caja-y', solicitanteId: 'otro-y' }));

    await fallar({ claveDeLimite: 'caja-z', solicitanteId: 'otro-z' });

    await expect(
      verificar.verificar(credencial({ claveDeLimite: 'caja-w', solicitanteId: 'otro-w' })),
    ).rejects.toBeInstanceOf(DemasiadosIntentosDeCredencial);
  });

  it('una ráfaga simultánea no se salta el límite: solo caben tantos intentos como el máximo', async () => {
    const resultados = await Promise.allSettled(
      Array.from({ length: 20 }, () => verificar.verificar(credencial({ contrasena: 'mala' }))),
    );

    const rechazados = resultados
      .filter((r) => r.status === 'rejected')
      .map((r) => (r as PromiseRejectedResult).reason);
    expect(rechazados.filter((error) => error instanceof CredencialIncorrecta)).toHaveLength(3);
    expect(rechazados.filter((error) => error instanceof DemasiadosIntentosDeCredencial)).toHaveLength(17);
  });
});
