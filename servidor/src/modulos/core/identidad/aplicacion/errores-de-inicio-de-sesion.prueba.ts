import { describe, expect, it } from 'vitest';
import { DemasiadosIntentosDeInicioDeSesion } from './errores-de-inicio-de-sesion.js';

const mensaje = (segundos: number, usuario: string | null) =>
  new DemasiadosIntentosDeInicioDeSesion(segundos, usuario).message;

describe('el aviso de espera al entrar', () => {
  it('dice cuánto esperar y a quién pedir otra contraseña', () => {
    expect(mensaje(30, 'ana')).toBe(
      'Van varios intentos con datos incorrectos. Espere 30 segundos y pruebe otra vez. ' +
        'Si no recuerda su contraseña, pida una nueva a quien administra los usuarios.',
    );
  });

  it('con un segundo lo dice en singular', () => {
    expect(mensaje(1, 'ana')).toContain('Espere 1 segundo y pruebe otra vez.');
  });

  it('es el mismo exista o no el usuario', () => {
    expect(mensaje(4, null)).toBe(mensaje(4, 'ana'));
  });
});
