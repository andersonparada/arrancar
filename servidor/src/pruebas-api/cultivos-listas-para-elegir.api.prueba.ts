import { beforeAll, describe, expect, it } from 'vitest';
import { MODULOS_DE_CULTIVOS } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/catalogos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Listas',
    usuario: 'propietariolistas',
    modulos: MODULOS_DE_CULTIVOS,
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ajena',
    usuario: 'propietarioajeno',
    modulos: MODULOS_DE_CULTIVOS,
  });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'CUL-B');
  await crearLocalidadDePrueba(cuenta.propietario, 'CUL-A');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  await cuenta.propietario.post(RUTA_DE_PARCELAS, cuerpoDeParcela({ localidadId, tipoId }));
  await crearLocalidadDePrueba(otraCuenta.propietario, 'AJENA-1');
});

describe('listas para elegir de Cultivos por API', () => {
  it('quien registra ciclos recibe cultivos y destinos, y localidades solo las asignadas, sin presupuesto', async () => {
    const operador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Registra',
      apellidos: 'Ciclos',
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.crear'],
    });

    const respuesta = await operador.get(RUTA);

    expect(respuesta.estado).toBe(200);
    // Cada quien ve solo las localidades que se le asignaron: este usuario nuevo todavía no tiene ninguna.
    expect(respuesta.cuerpo.localidades).toEqual([]);
    expect(respuesta.cuerpo.cultivos.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.destinos.length).toBeGreaterThan(0);
    expect(Array.isArray(respuesta.cuerpo.parcelas)).toBe(true);
    expect(respuesta.cuerpo.rubros).toEqual([]);
    expect(respuesta.cuerpo.tiposDeLabor).toEqual([]);
  });

  it('el propietario recibe las parcelas activas con su superficie útil', async () => {
    const respuesta = await cuenta.propietario.get(RUTA);

    expect(respuesta.cuerpo.localidades.map(({ nombre }: { nombre: string }) => nombre)).toEqual([
      'Finca CUL-A',
      'Finca CUL-B',
    ]);
    expect(respuesta.cuerpo.parcelas[0]).toEqual({
      id: expect.any(String),
      codigo: 'P-1',
      nombre: 'Potrero 1',
      localidadId: expect.any(String),
      superficieUtilM2: null,
      activo: true,
    });
    expect(respuesta.cuerpo.rubros.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.tiposDeLabor.length).toBeGreaterThan(0);
  });

  it('quien solo mira plantaciones recibe localidades y cultivos para filtrar, pero no parcelas ni destinos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Mira',
      apellidos: 'Plantaciones',
      permisos: ['cultivos.plantaciones.ver'],
    });

    const respuesta = await lector.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.cultivos.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.parcelas).toEqual([]);
    expect(respuesta.cuerpo.destinos).toEqual([]);
  });

  it('rubros y tipos de labor solo llegan a quien lleva el presupuesto (editar ciclos y ver costos)', async () => {
    const sinCostos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Costos',
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.editar'],
    });
    const conCostos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Con',
      apellidos: 'Costos',
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.editar', 'cultivos.costos.ver'],
    });

    expect((await sinCostos.get(RUTA)).cuerpo.rubros).toEqual([]);
    expect((await conCostos.get(RUTA)).cuerpo.rubros.length).toBeGreaterThan(0);
  });

  it('quien registra labores recibe tipos de labor y ciclos abiertos, pero no parcelas, rubros ni cultivos', async () => {
    const jornalero = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Anota',
      apellidos: 'Labores',
      permisos: ['cultivos.labores.ver', 'cultivos.labores.crear'],
    });

    const respuesta = await jornalero.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.tiposDeLabor.length).toBeGreaterThan(0);
    expect(Array.isArray(respuesta.cuerpo.ciclosParaLabor)).toBe(true);
    expect(respuesta.cuerpo.parcelas).toEqual([]);
    expect(respuesta.cuerpo.rubros).toEqual([]);
    expect(respuesta.cuerpo.cultivos).toEqual([]);
  });

  it('quien no usa ciclos ni plantaciones recibe 403', async () => {
    const otro = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Rubros',
      permisos: ['cultivos.rubros.ver'],
    });

    expect((await otro.get(RUTA)).estado).toBe(403);
  });

  it('otra cuenta ve solo sus localidades', async () => {
    const respuesta = await otraCuenta.propietario.get(RUTA);

    expect(respuesta.cuerpo.localidades.map(({ nombre }: { nombre: string }) => nombre)).toEqual(['Finca AJENA-1']);
    expect(respuesta.cuerpo.parcelas).toEqual([]);
  });
});
