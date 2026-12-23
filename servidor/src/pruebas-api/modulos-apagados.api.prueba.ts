import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ALIMENTAR = 'ganaderia.suministros.crear';
const MODULOS = ['terceros', 'parcelas', 'ganaderia'];

const entorno = usarEntornoApi();
let sin: CuentaDePrueba;
let con: CuentaDePrueba;

beforeAll(async () => {
  sin = await darDeAltaCuenta(entorno, { nombre: 'SinBodega', usuario: 'csinbodega', modulos: MODULOS });
  const modulos = [...MODULOS, 'inventarios'];
  con = await darDeAltaCuenta(entorno, { nombre: 'ConBodega', usuario: 'cconbodega', modulos });
});

const asignables = async (cuenta: CuentaDePrueba): Promise<string[]> => {
  const grupos = (await cuenta.propietario.get('/api/permisos')).cuerpo;
  return grupos.flatMap((grupo: { permisos: { clave: string }[] }) => grupo.permisos.map((p) => p.clave));
};

const permisosDeSesion = async (cuenta: CuentaDePrueba): Promise<string[]> =>
  (await cuenta.propietario.get('/api/sesion')).cuerpo.permisos;

const efectivosDe = async (usuario: string) => {
  const usuarios = (await sin.propietario.get('/api/usuarios')).cuerpo;
  const { id } = usuarios.find((u: { usuario: string }) => u.usuario === usuario);
  return (await sin.propietario.get(`/api/usuarios/${id}/permisos`)).cuerpo.efectivos;
};

describe('permisos que piden otro módulo', () => {
  it('sin Inventarios no se ofrecen en roles ni en la sesión, y los de lectura sí', async () => {
    for (const lista of [await asignables(sin), await permisosDeSesion(sin)]) {
      expect(lista).not.toContain(ALIMENTAR);
      expect(lista).toContain('ganaderia.suministros.ver');
    }
    expect(await asignables(con)).toContain(ALIMENTAR);
    expect(await permisosDeSesion(con)).toContain(ALIMENTAR);
  });

  it('con acceso total no sale como «módulo inactivo»', async () => {
    const claves = (await efectivosDe(sin.usuario)).map((p: { clave: string }) => p.clave);

    expect(claves).toContain('ganaderia.suministros.ver');
    expect(claves).not.toContain(ALIMENTAR);
  });

  it('uno ya guardado en un rol no se pierde: se ve como inactivo y no da derecho a nada', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, sin, {
      nombres: 'Vaquero',
      apellidos: 'Bodega',
      permisos: ['ganaderia.suministros.ver', ALIMENTAR],
    });
    const { usuario: nombre, permisos } = (await usuario.get('/api/sesion')).cuerpo;
    const guardado = (await efectivosDe(nombre.usuario)).find((p: { clave: string }) => p.clave === ALIMENTAR);
    const roles = (await sin.propietario.get('/api/roles')).cuerpo;

    expect(permisos).not.toContain(ALIMENTAR);
    expect(guardado).toMatchObject({ moduloActivo: false, origenes: [{ tipo: 'rol' }] });
    expect(roles.flatMap((rol: { permisos: string[] }) => rol.permisos)).toContain(ALIMENTAR);
  });
});
