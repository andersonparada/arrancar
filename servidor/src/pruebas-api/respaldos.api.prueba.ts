/** INST-5: quién se entera de cómo van los respaldos. Las pruebas no los vigilan, como el desarrollo y la demo. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinPermiso: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Respaldos', usuario: 'respaldada' });
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Aviso',
    permisos: ['usuarios.ver'],
  });
});

describe('aviso de respaldos', () => {
  it('soporte lo consulta sin elegir empresa y, sin estado que mirar, no hay aviso', async () => {
    const respuesta = await entorno.soporte.get('/api/plataforma/respaldo');

    expect([respuesta.estado, respuesta.cuerpo]).toEqual([200, expect.objectContaining({ vigilado: false })]);
  });

  it('quien tiene todos los permisos de la empresa ve solo si están al día, nunca el detalle', async () => {
    const resumen = await cuenta.propietario.get('/api/respaldo');
    const detalle = await cuenta.propietario.get('/api/plataforma/respaldo');

    expect(resumen.cuerpo).toEqual({ vigilado: false, alDia: true, avisar: false });
    expect(detalle.estado).toBe(403);
  });

  it('sin el permiso no se ve', async () => {
    expect((await sinPermiso.get('/api/respaldo')).estado).toBe(403);
  });
});
