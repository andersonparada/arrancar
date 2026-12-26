import { describe, expect, it } from 'vitest';
import { frenoDeInicioDeSesion } from '../../infraestructura/freno-de-inicio-de-sesion-en-memoria.js';
import { CredencialesIncorrectas, DemasiadosIntentosDeInicioDeSesion } from '../errores-de-inicio-de-sesion.js';
import { IniciarSesion } from './iniciar-sesion.js';

type Dependencias = ConstructorParameters<typeof IniciarSesion>[0];

const usuarioDe = (nombre: string) => ({
  id: { valor: nombre },
  activo: true,
  instantanea: () => ({ hashContrasena: 'buena' }),
});

/** Usuarios `supergod` y `duena`, los dos con la contraseña `buena`. */
function preparar() {
  const reloj = { ahora: 1_000_000 };
  const verificadas: string[] = [];
  const caso = new IniciarSesion({
    usuarios: {
      buscarPorNombre: async ({ valor }: { valor: string }) =>
        ['supergod', 'duena'].includes(valor) ? usuarioDe(valor) : null,
      registrarAcceso: async () => undefined,
    },
    cifrador: {
      coincide: async (hash: string | null, contrasena: string) => {
        verificadas.push(contrasena);
        return hash === contrasena;
      },
    },
    sesiones: { abrir: async () => true },
    tokens: { nuevo: () => 't', huellaDe: () => 'h' },
    vigencia: { vencimientoDesde: (desde: Date) => desde },
    freno: frenoDeInicioDeSesion(() => reloj.ahora),
  } as unknown as Dependencias);
  const entrar = (usuario: string, contrasena: string, direccionIp: string) =>
    caso
      .ejecutar({ usuario, contrasena, direccionIp, agenteUsuario: null })
      .then(() => 'dentro' as const)
      .catch((error: unknown) => error);
  const fallarDesdeMuchasIp = async (usuario: string, veces: number) => {
    const errores: unknown[] = [];
    for (let i = 0; i < veces; i++) errores.push(await entrar(usuario, 'mala', `10.0.0.${i}`));
    return errores;
  };
  return { entrar, fallarDesdeMuchasIp, reloj, verificadas };
}

describe('iniciar sesión: freno por usuario', () => {
  it.each(['supergod', 'nadie'])('cambiar de dirección no salta el freno de %s', async (usuario) => {
    const { fallarDesdeMuchasIp, verificadas } = preparar();

    const errores = await fallarDesdeMuchasIp(usuario, 8);

    expect(errores.slice(0, 5).every((e) => e instanceof CredencialesIncorrectas)).toBe(true);
    expect(errores.slice(5).every((e) => e instanceof DemasiadosIntentosDeInicioDeSesion)).toBe(true);
    expect(verificadas).toHaveLength(5);
  });

  it('una ráfaga simultánea no verifica más contraseñas que las permitidas', async () => {
    const { entrar, verificadas } = preparar();

    await Promise.all(Array.from({ length: 30 }, (_, i) => entrar('supergod', 'mala', `10.0.1.${i}`)));

    expect(verificadas).toHaveLength(5);
  });

  it('no es un bloqueo: pasada una espera corta la contraseña buena entra', async () => {
    const { entrar, fallarDesdeMuchasIp, reloj } = preparar();
    await fallarDesdeMuchasIp('supergod', 5);
    const frenado = (await entrar('supergod', 'buena', '1.1.1.1')) as DemasiadosIntentosDeInicioDeSesion;
    reloj.ahora += frenado.reintentarEnSegundos * 1000;

    expect(frenado.reintentarEnSegundos).toBe(1);
    expect(await entrar('supergod', 'buena', '1.1.1.1')).toBe('dentro');
  });

  it('los fallos de un extraño no frenan a la dirección desde la que ese usuario ya entró', async () => {
    const { entrar, fallarDesdeMuchasIp } = preparar();
    await entrar('duena', 'buena', '2.2.2.2');
    await fallarDesdeMuchasIp('duena', 20);

    expect(await entrar('duena', 'buena', '2.2.2.2')).toBe('dentro');
    expect(await entrar('duena', 'buena', '3.3.3.3')).toBeInstanceOf(DemasiadosIntentosDeInicioDeSesion);
  });

  it('el error solo nombra al usuario si existe', async () => {
    const { entrar } = preparar();

    expect(await entrar('duena', 'mala', 'a')).toMatchObject({ usuarioConocido: 'duena' });
    expect(await entrar('micontrasenasecreta', 'mala', 'a')).toMatchObject({ usuarioConocido: null });
  });
});
