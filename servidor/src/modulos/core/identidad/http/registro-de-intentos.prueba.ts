import { describe, expect, it, vi } from 'vitest';
import {
  CredencialesIncorrectas,
  DemasiadosIntentosDeInicioDeSesion,
} from '../aplicacion/errores-de-inicio-de-sesion.js';
import { anotarIntentoRechazado, anotarLimitePorDireccion } from './registro-de-intentos.js';

function solicitud() {
  const warn = vi.fn();
  return { warn, peticion: { ip: '1.2.3.4', log: { warn } } as never };
}

describe('registro de los intentos de entrar', () => {
  it.each([
    [new CredencialesIncorrectas('supergod'), { evento: 'inicio_de_sesion_fallido', usuario: 'supergod' }],
    [new CredencialesIncorrectas(null), { evento: 'inicio_de_sesion_fallido', usuario: null }],
    [
      new DemasiadosIntentosDeInicioDeSesion(8, 'duena'),
      { evento: 'inicio_de_sesion_frenado', usuario: 'duena', esperaEnSegundos: 8 },
    ],
  ])('deja una línea con la dirección y el usuario', (error, esperado) => {
    const { warn, peticion } = solicitud();

    anotarIntentoRechazado(peticion, error);

    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![0]).toEqual({ ip: '1.2.3.4', ...esperado });
  });

  it('otros errores no se anotan aquí', () => {
    const { warn, peticion } = solicitud();

    anotarIntentoRechazado(peticion, new Error('sin base'));

    expect(warn).not.toHaveBeenCalled();
  });

  it('el tope por dirección también se anota', () => {
    const { warn, peticion } = solicitud();

    anotarLimitePorDireccion(peticion);

    expect(warn.mock.calls[0]![0]).toEqual({ evento: 'inicio_de_sesion_frenado_por_ip', ip: '1.2.3.4' });
  });
});
