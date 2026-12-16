import { beforeAll, describe, expect, it } from 'vitest';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/catalogos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Conteos',
    usuario: 'propietarioconteos',
    modulos: ['terceros', 'parcelas', 'ganaderia'],
  });
  await crearLocalidadDePrueba(cuenta.propietario, 'CNT-A');
});

describe('listas para elegir de los conteos por API', () => {
  it('quien solo cuenta (ganaderia.conteos.*) recibe las listas de ubicaciones en vez de un 403', async () => {
    const contador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Contador',
      apellidos: 'Deconteos',
      permisos: ['ganaderia.conteos.ver', 'ganaderia.conteos.crear'],
    });

    const respuesta = await contador.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(Array.isArray(respuesta.cuerpo.fincas)).toBe(true);
    expect(Array.isArray(respuesta.cuerpo.parcelas)).toBe(true);
    expect(respuesta.cuerpo.terceros).toEqual([]);
  });

  it('quien solo mira conteos también las recibe, y quien no tiene ningún permiso de ganadería, 403', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Deconteos',
      permisos: ['ganaderia.conteos.ver'],
    });
    const ajeno = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Deganaderia',
      permisos: ['empresas.localidades.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await ajeno.get(RUTA)).estado).toBe(403);
  });
});
