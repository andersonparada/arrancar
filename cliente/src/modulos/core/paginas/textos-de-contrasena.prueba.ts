import { describe, expect, it } from 'vitest';
import { VENTANAS_CORE } from '../textos';

describe('cambio obligatorio de contraseña', () => {
  it('avisa de antemano que hay que entrar otra vez, sea cuenta nueva o no', () => {
    const { descripcion, descripcionDeCuentaNueva } = VENTANAS_CORE.cambiarContrasena;
    const sigue = 'Al cambiarla, entre otra vez con su mismo usuario y la contraseña nueva.';

    expect(descripcion).toContain(sigue);
    expect(descripcionDeCuentaNueva).toContain(sigue);
  });
});
