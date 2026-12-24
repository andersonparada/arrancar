/** SOP-1d y 1e: las escrituras de usuarios, de roles y de la propia contraseña tienen un tope por minuto y por quien las hace. */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAlta, esperarError, estrenar } from './soporte/fin-del-alta.js';

const entorno = usarEntornoApi();

describe('repetir sin parar la edición de un usuario', () => {
  it('se corta en el número 61 y cuenta junto con las demás escrituras de usuarios', async () => {
    const { propietarioId } = await darDeAlta(entorno, 'Tope', 'duenatope');
    const propietario = await estrenar(entorno, 'duenatope');
    const editar = () => propietario.patch(`/api/usuarios/${propietarioId}`, { nombres: 'Persona' });

    for (let i = 0; i < 60; i++) expect((await editar()).estado).toBeLessThan(300);

    esperarError(await editar(), 429, 'demasiados_cambios_de_usuarios');
    const otra = await propietario.put(`/api/usuarios/${propietarioId}/contrasena`, { contrasena: 'otra-mas-larga' });
    expect(otra.estado).toBe(429);
    expect((await propietario.get('/api/usuarios')).estado).toBe(200);
  });
});

describe('repetir sin parar las escrituras de roles', () => {
  it('se corta en el número 61', async () => {
    await darDeAlta(entorno, 'Tope de roles', 'duenaroles');
    const propietario = await estrenar(entorno, 'duenaroles');
    const borrar = () => propietario.delete('/api/roles/00000000-0000-4000-8000-000000000000');

    for (let i = 0; i < 60; i++) expect((await borrar()).estado).toBe(404);

    esperarError(await borrar(), 429, 'demasiadas_solicitudes');
    esperarError(await propietario.post('/api/roles', { nombre: 'Otro', permisos: [] }), 429, 'demasiadas_solicitudes');
    expect((await propietario.get('/api/roles')).estado).toBe(200);
  });
});

describe('probar contraseñas actuales desde una sesión abierta', () => {
  it('se corta en el intento 11', async () => {
    await darDeAlta(entorno, 'Tope propia', 'duenapropia');
    const propietario = await estrenar(entorno, 'duenapropia');
    const probar = () =>
      propietario.put('/api/sesion/contrasena', { contrasena: 'otra-mas-larga', contrasenaActual: 'no-es-esta' });

    // El estreno ya gastó un intento.
    for (let i = 0; i < 9; i++) esperarError(await probar(), 400, 'contrasena_actual_incorrecta');

    esperarError(await probar(), 429, 'demasiadas_solicitudes');
  });
});
