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

  it('quien registra compras recibe los terceros; quien solo registra bajas, las fincas y no los terceros', async () => {
    const comprador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Camila',
      apellidos: 'Compradora',
      permisos: ['ganaderia.compras.ver', 'ganaderia.compras.crear'],
    });
    const bajero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Bruno',
      apellidos: 'Bajero',
      permisos: ['ganaderia.bajas.ver', 'ganaderia.bajas.crear'],
    });

    const deCompras = await comprador.get(RUTA);
    const deBajas = await bajero.get(RUTA);

    expect(deCompras.estado).toBe(200);
    expect(deCompras.cuerpo.terceros.length).toBeGreaterThan(0);
    expect(deBajas.estado).toBe(200);
    expect(deBajas.cuerpo.terceros).toEqual([]);
  });

  it('quien solo tiene reportes.ver recibe fincas y terceros (id y nombre) para filtrar, solo de sus fincas', async () => {
    await crearLocalidadDePrueba(cuenta.propietario, 'LEC-A');
    const sinFincas = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Daniel',
      apellidos: 'Dueño',
      permisos: ['ganaderia.reportes.ver'],
    });
    const conFinca = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Carla',
      apellidos: 'Contadora',
      permisos: [
        ...['ganaderia.reportes.ver', 'empresas.localidades.ver', 'empresas.localidades.crear'],
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(conFinca, 'LEC-S');

    const vacio = await sinFincas.get(RUTA);
    const propio = await conFinca.get(RUTA);

    expect(vacio.estado).toBe(200);
    expect(vacio.cuerpo.fincas).toEqual([]);
    expect(vacio.cuerpo.terceros).toHaveLength(1);
    expect(Object.keys(vacio.cuerpo.terceros[0]).sort()).toEqual(['id', 'nombre']);
    expect(propio.cuerpo.fincas).toEqual([{ id: suya, nombre: expect.any(String) }]);
    expect(propio.cuerpo.articulos).toEqual([]);
    expect(propio.cuerpo.razas).toEqual([]);
    expect(propio.cuerpo.fierros).toEqual([]);
  });

  it('quien solo ve ventas recibe los terceros para filtrar por cliente', async () => {
    const vendedor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Vera',
      apellidos: 'Vendedora',
      permisos: ['ganaderia.ventas.ver'],
    });

    const respuesta = await vendedor.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.terceros).toHaveLength(1);
    expect(Object.keys(respuesta.cuerpo.terceros[0]).sort()).toEqual(['id', 'nombre']);
  });
});
