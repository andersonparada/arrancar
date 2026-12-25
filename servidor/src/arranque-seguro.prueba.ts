import { describe, expect, it } from 'vitest';
import { exigirArranqueSeguro, motivosDeRolInseguro, secretosQueSobran } from './arranque-seguro.js';

const ROL_DE_LA_APP = { superusuario: false, saltaRls: false, esDuenoDeLaBase: false };

describe('arranque seguro en producción', () => {
  it('sin secretos ajenos y con el rol de la aplicación, arranca', () => {
    expect(() => exigirArranqueSeguro({}, ROL_DE_LA_APP)).not.toThrow();
  });

  it('se detiene si recibe la credencial del dueño o la contraseña de soporte, sin mostrar su valor', () => {
    const entorno = { DATABASE_URL_PROPIETARIO: 'postgres://dueno:secreto@x/y', SUPERACCESO_CONTRASENA: 'otra-clave' };
    expect(secretosQueSobran(entorno)).toEqual(['DATABASE_URL_PROPIETARIO', 'SUPERACCESO_CONTRASENA']);
    expect(() => exigirArranqueSeguro(entorno, ROL_DE_LA_APP)).toThrow(/DATABASE_URL_PROPIETARIO/);
    expect(() => exigirArranqueSeguro(entorno, ROL_DE_LA_APP)).not.toThrow(/secreto|otra-clave/);
  });

  it('se detiene si DATABASE_URL apunta a un rol que se salta las políticas', () => {
    const rol = { superusuario: true, saltaRls: true, esDuenoDeLaBase: true };
    expect(motivosDeRolInseguro(rol)).toHaveLength(3);
    expect(() => exigirArranqueSeguro({}, { ...ROL_DE_LA_APP, esDuenoDeLaBase: true })).toThrow(/dueño de la base/);
  });
});
