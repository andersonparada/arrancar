import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RUBROS_INICIALES, TIPOS_DE_LABOR_INICIALES } from '../../../dominio/catalogos-iniciales.js';
import { SemillasEnMemoria } from '../../../pruebas/dobles-de-semillas.js';
import { SembrarCatalogosDeCultivos } from './sembrar-catalogos-de-cultivos.js';
import { TomarAvisoDeGanado } from './tomar-aviso-de-ganado.js';

const operador = operadorDePrueba();

const modulos = (...claves: string[]) => ({ activosPara: async () => new Set(['cultivos', ...claves]) });
let auditoria = new AuditoriaEnMemoria();
const sembradorCon = (semillas: SemillasEnMemoria, ...claves: string[]) =>
  new SembrarCatalogosDeCultivos(semillas, modulos(...claves), auditoria);

beforeEach(() => {
  auditoria = new AuditoriaEnMemoria();
});

/** Los nombres activos e inactivos de un catálogo. */
const nombres = (registros: { instantanea(): { nombre: string; activo: boolean } }[], activo: boolean) =>
  registros
    .map((r) => r.instantanea())
    .filter((r) => r.activo === activo)
    .map((r) => r.nombre);

describe('catálogos sugeridos de Cultivos', () => {
  it('a una empresa sin catálogos le siembra rubros, tipos de labor, destinos y cultivos', async () => {
    const semillas = new SemillasEnMemoria();

    await sembradorCon(semillas).ejecutar(operador);

    expect(semillas.rubros).toHaveLength(RUBROS_INICIALES.length);
    expect(semillas.tiposDeLabor).toHaveLength(TIPOS_DE_LABOR_INICIALES.length);
    expect(semillas.destinos.map((destino) => destino.instantanea().nombre)).toEqual([
      'Grano',
      'Silo',
      'Forraje verde',
      'Elote',
    ]);
    expect(semillas.cultivos.length).toBeGreaterThan(10);
  });

  it('cada tipo de labor queda ligado a un rubro sembrado', async () => {
    const semillas = new SemillasEnMemoria();

    await sembradorCon(semillas).ejecutar(operador);

    const rubros = new Set(semillas.rubros.map((rubro) => rubro.id.valor));
    expect(semillas.tiposDeLabor.every((tipo) => rubros.has(tipo.instantanea().rubroId))).toBe(true);
  });

  it('la papaya, la piña y el plátano son ciclo productivo, y el café y el aguacate, plantación', async () => {
    const semillas = new SemillasEnMemoria();

    await sembradorCon(semillas).ejecutar(operador);

    const tratamiento = (nombre: string) =>
      semillas.cultivos.map((c) => c.instantanea()).find((c) => c.nombre === nombre)?.tratamientoDeSiembra;
    expect(['Papaya', 'Piña', 'Plátano'].map(tratamiento)).toEqual(Array(3).fill('ciclo_productivo'));
    expect(['Café', 'Aguacate'].map(tratamiento)).toEqual(['plantacion', 'plantacion']);
    expect(tratamiento('Maíz')).toBeNull();
  });

  it('una empresa que ya tiene catálogos no recibe nada más', async () => {
    const semillas = new SemillasEnMemoria();
    const sembrar = sembradorCon(semillas);
    await sembrar.ejecutar(operador);
    const siembras = semillas.siembras;

    await sembrar.ejecutar(operador);

    expect(semillas.siembras).toBe(siembras);
  });

  it('si la empresa elimina todo un catálogo, no se vuelve a sembrar', async () => {
    const semillas = new SemillasEnMemoria();
    const sembrar = sembradorCon(semillas);
    await sembrar.ejecutar(operador);
    semillas.destinos = [];
    semillas.cultivos = [];
    semillas.rubros = [];
    semillas.tiposDeLabor = [];

    await sembrar.ejecutar(operador);

    expect([semillas.destinos, semillas.cultivos, semillas.rubros, semillas.tiposDeLabor]).toEqual([[], [], [], []]);
  });

  it('sin Ganadería, lo del silo y el forraje nace inactivo', async () => {
    const semillas = new SemillasEnMemoria();

    await sembradorCon(semillas).ejecutar(operador);

    expect(nombres(semillas.destinos, false)).toEqual(['Silo', 'Forraje verde']);
    expect(nombres(semillas.destinos, true)).toEqual(['Grano', 'Elote']);
    expect(nombres(semillas.tiposDeLabor, false)).toEqual(['Picado y ensilado']);
    expect(nombres(semillas.rubros, false)).toEqual(['Ensilado']);
  });

  it('con Ganadería, todo nace activo y no hay aviso', async () => {
    const semillas = new SemillasEnMemoria();

    await sembradorCon(semillas, 'ganaderia').ejecutar(operador);

    expect(nombres(semillas.destinos, false)).toEqual([]);
    expect(nombres(semillas.rubros, false)).toEqual([]);
    expect(await semillas.tomarAviso()).toEqual([]);
  });

  it('al encender Ganadería activa una sola vez lo que nadie editó, y lo avisa', async () => {
    const semillas = new SemillasEnMemoria();
    await sembradorCon(semillas).ejecutar(operador);
    semillas.editados.add('Silo');

    await sembradorCon(semillas, 'ganaderia').ejecutar(operador);

    expect(nombres(semillas.destinos, false)).toEqual(['Silo']);
    expect(nombres(semillas.tiposDeLabor, false)).toEqual([]);
    expect(await semillas.tomarAviso()).toEqual(['Forraje verde']);
    expect(auditoria.acciones()).toEqual([
      'cultivos.rubros:reactivar',
      'cultivos.tipos-de-labor:reactivar',
      'cultivos.destinos:reactivar',
    ]);
    semillas.editados.clear();
    await sembradorCon(semillas, 'ganaderia').ejecutar(operador);
    expect(nombres(semillas.destinos, false)).toEqual(['Silo']);
  });

  it('la labor que se activa arrastra su rubro aunque la empresa lo haya editado', async () => {
    const semillas = new SemillasEnMemoria();
    await sembradorCon(semillas).ejecutar(operador);
    semillas.editados.add('Ensilado');

    await sembradorCon(semillas, 'ganaderia').ejecutar(operador);

    expect(nombres(semillas.tiposDeLabor, false)).toEqual([]);
    expect(nombres(semillas.rubros, false)).toEqual([]);
    expect(auditoria.acciones()).toContain('cultivos.rubros:reactivar');
  });

  it('el aviso nombra lo activado y se entrega una sola vez', async () => {
    const semillas = new SemillasEnMemoria();
    await sembradorCon(semillas).ejecutar(operador);
    const tomar = new TomarAvisoDeGanado({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      siembra: sembradorCon(semillas, 'ganaderia'),
      semillas,
    });

    expect(await tomar.ejecutar(operador)).toEqual({ aviso: 'Se activaron los destinos Silo y Forraje verde' });
    expect(await tomar.ejecutar(operador)).toEqual({ aviso: null });
  });
});
