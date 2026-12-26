import { describe, expect, it } from 'vitest';
import { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { CREDENCIALES_SOPORTE } from './soporte/base-datos-de-prueba.js';

const entorno = usarEntornoApi();

/** Cada intento llega desde una dirección distinta, como en un ataque repartido. */
async function probarDesdeMuchasDirecciones(usuario: string, veces: number) {
  const respuestas = [];
  for (let i = 1; i <= veces; i++) {
    const atacante = new ClienteApi(entorno.app, `203.0.113.${i}`);
    respuestas.push(await atacante.iniciarSesion(usuario, 'adivinando'));
  }
  return respuestas;
}

describe('inicio de sesión: freno por usuario', () => {
  it.each(['supergod', 'noexiste'])('cambiar de dirección no salta el freno de %s', async (usuario) => {
    const respuestas = await probarDesdeMuchasDirecciones(usuario, 6);

    expect(respuestas.map((r) => r.estado)).toEqual([401, 401, 401, 401, 401, 429]);
    expect(respuestas[5]!.cuerpo.error.codigo).toBe('demasiados_intentos_de_inicio_de_sesion');
    expect(respuestas[5]!.cabeceras['retry-after']).toBe('1');
    expect(JSON.stringify(respuestas[5]!.cuerpo)).not.toContain(usuario);
  });

  it('soporte entra desde su dirección de siempre aunque otros sigan fallando con su nombre', async () => {
    await probarDesdeMuchasDirecciones('supergod', 3);

    const respuesta = await entorno
      .nuevoCliente()
      .iniciarSesion(CREDENCIALES_SOPORTE.usuario, CREDENCIALES_SOPORTE.contrasena);

    expect(respuesta.estado).toBe(204);
  });
});
