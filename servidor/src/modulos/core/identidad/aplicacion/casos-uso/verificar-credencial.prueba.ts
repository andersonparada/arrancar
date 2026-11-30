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

function usuarioDe(cambios: { activo?: boolean; esSuperacceso?: boolean } = {}): Usuario {
  return {
    id: { valor: 'id-de-ana' },
    activo: cambios.activo ?? true,
    esSuperacceso: cambios.esSuperacceso ?? false,
    instantanea: () => ({ hashContrasena: 'hash:secreta1' }),
  } as unknown as Usuario;
}

let usuarioGuardado: Usuario | null;
let verificar: VerificarCredencial;

const credencial = (cambios: { usuario?: string; contrasena?: string; claveDeLimite?: string } = {}) => ({
  usuario: 'ana',
  contrasena: 'secreta1',
  claveDeLimite: 'caja-1',
  ...cambios,
});

const fallar = (cambios: { usuario?: string; claveDeLimite?: string } = {}) =>
  verificar.verificar(credencial({ ...cambios, contrasena: 'mala' })).catch(() => undefined);

beforeEach(() => {
  usuarioGuardado = usuarioDe();
  verificar = new VerificarCredencial({
    usuarios: { buscarPorNombre: async () => usuarioGuardado } as unknown as RepositorioUsuarios,
    cifrador,
    limite: new LimiteDeIntentosEnMemoria({ maximo: 3, ventanaEnSegundos: 600 }),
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
});
