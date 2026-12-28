/** INST-11: quién consulta los avisos del servidor. Fuera de producción no se vigila, como en desarrollo y la demo. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinPermiso: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Vigilada', usuario: 'vigilada' });
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Vigia',
    permisos: ['usuarios.ver'],
  });
});

const QUIETO = { vigilado: false, version: null, avisos: [] };
const HORA = '?hora=2001-01-01T00:00:00.000Z';

describe('avisos del servidor', () => {
  it('soporte los consulta sin elegir empresa', async () => {
    const respuesta = await entorno.soporte.get(`/api/plataforma/avisos-del-servidor${HORA}`);

    expect([respuesta.estado, respuesta.cuerpo]).toEqual([200, QUIETO]);
  });

  it('en la empresa los ve quien ve el aviso de respaldos, y nadie más', async () => {
    expect((await cuenta.propietario.get('/api/avisos-del-servidor')).cuerpo).toEqual(QUIETO);
    expect((await cuenta.propietario.get('/api/plataforma/avisos-del-servidor')).estado).toBe(403);
    expect((await sinPermiso.get('/api/avisos-del-servidor')).estado).toBe(403);
  });
});
