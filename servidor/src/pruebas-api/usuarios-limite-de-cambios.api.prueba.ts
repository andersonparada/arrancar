/** SOP-1d: las escrituras de usuarios tienen un tope por minuto y por quien las hace. */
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
