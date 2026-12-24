import { describe, expect, it } from 'vitest';
import {
  aplicarEntorno,
  BarreraDeDemo,
  conBase,
  exigirAplicacionEnLaDemo,
  exigirBaseDeDemo,
  leerEntorno,
} from './entorno.js';

const VARIABLES = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgres://arrancar_app:x@localhost:5433/arrancar',
  DATABASE_URL_PROPIETARIO: 'postgres://arrancar:x@localhost:5433/arrancar',
  DEMO_CONTRASENA: 'x'.repeat(12),
};

const con = (cambios: Record<string, string | undefined>) => () => leerEntorno({ ...VARIABLES, ...cambios });

describe('las barreras antes de conectarse', () => {
  it('acepta el entorno de desarrollo', () => {
    expect(con({})).not.toThrow();
  });

  it('B1: se niega en producción', () => {
    expect(con({ NODE_ENV: 'production' })).toThrow(/production/);
  });

  it.each([
    ['DATABASE_URL', 'postgres://a:x@bd.ejemplo.com:5433/arrancar'],
    ['DATABASE_URL_PROPIETARIO', 'postgres://a:x@10.0.0.5:5433/arrancar'],
    ['DATABASE_URL', 'postgres://a:x@localhost:5433/arrancar?host=bd.ejemplo.com'],
    ['DATABASE_URL_PROPIETARIO', 'postgres://a:x@localhost:5434/arrancar'],
    ['DATABASE_URL', 'http://localhost:5433/arrancar'],
    ['DATABASE_URL_PROPIETARIO', undefined],
  ])('B2: se niega con %s = %s', (variable, valor) => {
    expect(con({ [variable]: valor })).toThrow(BarreraDeDemo);
  });

  it('B2: acepta 127.0.0.1 y ::1 si las dos conexiones coinciden', () => {
    for (const servidor of ['127.0.0.1', '[::1]']) {
      const url = `postgres://a:x@${servidor}:5433/arrancar`;
      expect(con({ DATABASE_URL: url, DATABASE_URL_PROPIETARIO: url })).not.toThrow();
    }
  });

  it('B5: se niega sin contraseña o con una corta', () => {
    expect(con({ DEMO_CONTRASENA: undefined })).toThrow(/DEMO_CONTRASENA/);
    expect(con({ DEMO_CONTRASENA: 'x'.repeat(11) })).toThrow(/DEMO_CONTRASENA/);
  });
});

describe('las bases y las variables de la demo', () => {
  it('B3: solo valen los dos nombres exactos', () => {
    expect(exigirBaseDeDemo('arrancar_demo')).toBe('arrancar_demo');
    expect(exigirBaseDeDemo('arrancar_demo_copia')).toBe('arrancar_demo_copia');
    for (const ajena of ['arrancar', 'arrancar_demo_2', 'postgres', 'ARRANCAR_DEMO', '']) {
      expect(() => exigirBaseDeDemo(ajena)).toThrow(BarreraDeDemo);
    }
  });

  it('B3: la aplicación ya configurada apunta a la base de trabajo en sus dos conexiones', () => {
    const demo = 'postgres://a:x@localhost:5433/arrancar_demo';
    const conLasDos = (DATABASE_URL?: string, DATABASE_URL_PROPIETARIO?: string) => () =>
      exigirAplicacionEnLaDemo({ DATABASE_URL, DATABASE_URL_PROPIETARIO });
    expect(conLasDos(demo, demo)).not.toThrow();
    const ajenas = [conBase(demo, 'arrancar'), conBase(demo, 'arrancar_demo_copia'), `${demo}?database=arrancar`];
    for (const ajena of [...ajenas, undefined]) {
      expect(conLasDos(ajena, demo)).toThrow(BarreraDeDemo);
      expect(conLasDos(demo, ajena)).toThrow(BarreraDeDemo);
    }
  });

  it('apunta la aplicación a la base de la demo sin tomar lo demás del .env', () => {
    const destino: NodeJS.ProcessEnv = { PUERTO: '3100', SUPERACCESO_USUARIO: 'supergod', CLAVE_SECRETOS: 'algo' };
    aplicarEntorno(leerEntorno(VARIABLES), 'test', destino);
    expect(destino.DATABASE_URL).toBe(conBase(VARIABLES.DATABASE_URL, 'arrancar_demo'));
    expect(destino.DATABASE_URL_PROPIETARIO).toBe(conBase(VARIABLES.DATABASE_URL_PROPIETARIO, 'arrancar_demo'));
    expect(destino.PUERTO).toBe('3110');
    expect(destino.URL_PUBLICA).toBe('http://localhost:3110');
    expect(destino.NODE_ENV).toBe('test');
    expect(destino.SUPERACCESO_USUARIO).toBeUndefined();
    expect(destino.CLAVE_SECRETOS).toBeUndefined();
  });
});
