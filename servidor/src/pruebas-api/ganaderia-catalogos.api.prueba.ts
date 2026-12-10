import { beforeAll, describe, expect, it } from 'vitest';
import { crearReferencias, datosDeArticulo } from './inventarios.soporte.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/catalogos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Listas', usuario: 'propietariolistas', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  await crearLocalidadDePrueba(cuenta.propietario, 'GAN-B');
  await crearLocalidadDePrueba(cuenta.propietario, 'GAN-A');
  await crearTerceroDePrueba(cuenta.propietario, 'Zeta Ganaderos');
  await crearTerceroDePrueba(cuenta.propietario, 'Alfa Ganaderos');
  await cuenta.propietario.post(
    '/api/inventarios/articulos',
    datosDeArticulo(await crearReferencias(cuenta.propietario)),
  );
  await crearLocalidadDePrueba(otraCuenta.propietario, 'AJENA-1');
  await crearTerceroDePrueba(otraCuenta.propietario, 'Tercero ajeno');
});

describe('listas para elegir de Ganadería por API', () => {
  it('ofrece fincas, terceros y artículos de la empresa, por nombre y sin los de otra cuenta', async () => {
    const respuesta = await cuenta.propietario.get(RUTA);
    const nombres = (lista: Array<{ nombre: string }>) => lista.map(({ nombre }) => nombre);

    expect(respuesta.estado).toBe(200);
    expect(nombres(respuesta.cuerpo.fincas)).toEqual(['Finca GAN-A', 'Finca GAN-B']);
    expect(nombres(respuesta.cuerpo.terceros)).toEqual(['Alfa Ganaderos', 'Zeta Ganaderos']);
    expect(respuesta.cuerpo.articulos).toHaveLength(1);
    expect(respuesta.cuerpo.articulos[0]).toEqual({
      id: expect.any(String),
      codigo: expect.any(String),
      nombre: expect.any(String),
    });
  });

  it('quien solo registra establecimientos recibe fincas y terceros, pero no artículos', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Encargado',
      apellidos: 'Establecimientos',
      permisos: ['ganaderia.establecimientos.ver', 'ganaderia.establecimientos.crear'],
    });

    const respuesta = await encargado.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.terceros).toHaveLength(2);
    expect(respuesta.cuerpo.articulos).toEqual([]);
  });

  it('quien solo registra productos sanitarios recibe artículos, pero no fincas ni terceros', async () => {
    const bodeguero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Bodeguero',
      apellidos: 'Productos',
      permisos: ['ganaderia.productos-sanitarios.ver', 'ganaderia.productos-sanitarios.editar'],
    });

    const respuesta = await bodeguero.get(RUTA);

    expect(respuesta.cuerpo.articulos).toHaveLength(1);
    expect(respuesta.cuerpo.fincas).toEqual([]);
    expect(respuesta.cuerpo.terceros).toEqual([]);
  });

  it('quien solo mira (establecimientos, productos, lotes o traslados) no recibe las listas: 403', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Listas',
      permisos: [
        'ganaderia.establecimientos.ver',
        'ganaderia.productos-sanitarios.ver',
        'ganaderia.lotes.ver',
        'ganaderia.traslados.ver',
      ],
    });

    expect((await lector.get(RUTA)).estado).toBe(403);
  });

  it('quien solo mira animales pide fincas y potreros para filtrar (los de sus fincas), pero no terceros, razas ni fierros', async () => {
    const vaquero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Vaquero',
      apellidos: 'Del Hato',
      permisos: ['ganaderia.animales.ver'],
    });

    const respuesta = await vaquero.get(RUTA);

    expect(respuesta.estado).toBe(200);
    // Cada quien ve solo las fincas que se le asignaron: este usuario nuevo todavía no tiene ninguna.
    expect(respuesta.cuerpo.fincas).toEqual([]);
    expect(respuesta.cuerpo.parcelas).toEqual([]);
    expect(respuesta.cuerpo.terceros).toEqual([]);
    expect(respuesta.cuerpo.razas).toEqual([]);
    expect(respuesta.cuerpo.fierros).toEqual([]);
  });

  it('quien da de alta animales recibe además terceros, razas y fierros', async () => {
    const alta = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Alta',
      apellidos: 'De Animales',
      permisos: ['ganaderia.animales.ver', 'ganaderia.animales.crear'],
    });

    const respuesta = await alta.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.terceros).toHaveLength(2);
    expect(respuesta.cuerpo.articulos).toEqual([]);
    expect(Array.isArray(respuesta.cuerpo.razas)).toBe(true);
    expect(Array.isArray(respuesta.cuerpo.fierros)).toBe(true);
  });

  it('quien traslada o maneja lotes recibe fincas y potreros sin necesitar ver animales', async () => {
    const operador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Alfonso',
      apellidos: 'Del Traslado',
      permisos: ['ganaderia.traslados.crear', 'ganaderia.lotes.editar'],
    });

    const respuesta = await operador.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(Array.isArray(respuesta.cuerpo.fincas)).toBe(true);
    expect(Array.isArray(respuesta.cuerpo.parcelas)).toBe(true);
    expect(respuesta.cuerpo.terceros).toEqual([]);
  });

  it('quien abre la manga (jornadas.crear) recibe las fincas sin necesitar ver animales', async () => {
    const operador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Manuel',
      apellidos: 'De La Manga',
      permisos: ['ganaderia.jornadas.crear', 'ganaderia.pesajes.crear'],
    });

    const respuesta = await operador.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(Array.isArray(respuesta.cuerpo.fincas)).toBe(true);
  });
});
