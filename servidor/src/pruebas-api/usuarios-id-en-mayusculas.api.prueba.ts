import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

/** Un UUID en mayúsculas es el mismo usuario: las reglas sobre uno mismo no se saltan escribiéndolo así. */
const entorno = usarEntornoApi();
let administrador: ClienteApi;
let miRuta: string;

beforeAll(async () => {
  const cuenta = await darDeAltaCuenta(entorno, { nombre: 'Mayúsculas', usuario: 'propietariomayus' });
  administrador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Administra',
    apellidos: 'Usuarios',
    permisos: ['usuarios.ver', 'usuarios.editar', 'usuarios.asignar-permisos'],
  });
  const yo = (await administrador.get('/api/sesion')).cuerpo.usuario.id as string;
  miRuta = `/api/usuarios/${yo.toUpperCase()}`;
});

describe('el id propio escrito en mayúsculas', () => {
  it('no permite cambiarse los roles ni los permisos', async () => {
    const respuesta = await administrador.put(`${miRuta}/permisos`, { rolIds: [], permisos: ['usuarios.crear'] });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('no_puede_cambiarse_a_si_mismo');
  });

  it('no permite cambiar la contraseña sin escribir la actual', async () => {
    const respuesta = await administrador.put(`${miRuta}/contrasena`, { contrasena: 'contrasena-nueva-segura' });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('contrasena_actual_incorrecta');
  });

  it('no permite desactivarse', async () => {
    const respuesta = await administrador.patch(miRuta, { activo: false });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('no_puede_cambiarse_a_si_mismo');
  });
});
