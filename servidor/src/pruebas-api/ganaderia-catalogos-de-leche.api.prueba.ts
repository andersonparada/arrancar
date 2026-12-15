import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/catalogos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Leche',
    usuario: 'propietarioleche',
    modulos: ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'ganaderia'],
  });
  await cuenta.propietario.post('/api/terceros', { tipo: 'individual', nombres: 'Rosa', apellidos: 'Lechera' });
});

describe('fincas y compradores para el ordeño del día', () => {
  it('quien registra ordeños recibe las fincas y los terceros sin ver Empresas ni Terceros', async () => {
    const vaquero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Vicente',
      apellidos: 'Ordeñador',
      permisos: [
        'ganaderia.leche.ver',
        'ganaderia.leche.crear',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    await crearLocalidadDePrueba(vaquero, 'LECHE-1');

    const respuesta = await vaquero.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.fincas.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.terceros).toHaveLength(1);
    expect(respuesta.cuerpo.articulos).toEqual([]);
    expect(respuesta.cuerpo.razas).toEqual([]);
  });

  it('quien solo ve la leche no recibe listas: 403', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Lechero',
      permisos: ['ganaderia.leche.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(403);
  });
});
