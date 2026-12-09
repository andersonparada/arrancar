import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RUBROS_INICIALES, TIPOS_DE_LABOR_INICIALES } from '../../../dominio/catalogos-iniciales.js';
import { SemillasEnMemoria } from '../../../pruebas/dobles-de-semillas.js';
import { SembrarCatalogosDeCultivos } from './sembrar-catalogos-de-cultivos.js';

const operador = operadorDePrueba();

describe('catálogos sugeridos de Cultivos', () => {
  it('a una empresa sin catálogos le siembra rubros, tipos de labor, destinos y cultivos', async () => {
    const semillas = new SemillasEnMemoria();

    await new SembrarCatalogosDeCultivos(semillas).ejecutar(operador);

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

    await new SembrarCatalogosDeCultivos(semillas).ejecutar(operador);

    const rubros = new Set(semillas.rubros.map((rubro) => rubro.id.valor));
    expect(semillas.tiposDeLabor.every((tipo) => rubros.has(tipo.instantanea().rubroId))).toBe(true);
  });

  it('la papaya, la piña y el plátano son ciclo productivo, y el café y el aguacate, plantación', async () => {
    const semillas = new SemillasEnMemoria();

    await new SembrarCatalogosDeCultivos(semillas).ejecutar(operador);

    const tratamiento = (nombre: string) =>
      semillas.cultivos.map((c) => c.instantanea()).find((c) => c.nombre === nombre)?.tratamientoDeSiembra;
    expect(['Papaya', 'Piña', 'Plátano'].map(tratamiento)).toEqual(Array(3).fill('ciclo_productivo'));
    expect(['Café', 'Aguacate'].map(tratamiento)).toEqual(['plantacion', 'plantacion']);
    expect(tratamiento('Maíz')).toBeNull();
  });

  it('una empresa que ya tiene catálogos no recibe nada más', async () => {
    const semillas = new SemillasEnMemoria();
    const sembrar = new SembrarCatalogosDeCultivos(semillas);
    await sembrar.ejecutar(operador);
    const siembras = semillas.siembras;

    await sembrar.ejecutar(operador);

    expect(semillas.siembras).toBe(siembras);
  });

  it('si la empresa elimina todo un catálogo, no se vuelve a sembrar', async () => {
    const semillas = new SemillasEnMemoria();
    const sembrar = new SembrarCatalogosDeCultivos(semillas);
    await sembrar.ejecutar(operador);
    semillas.destinos = [];
    semillas.cultivos = [];
    semillas.rubros = [];
    semillas.tiposDeLabor = [];

    await sembrar.ejecutar(operador);

    expect([semillas.destinos, semillas.cultivos, semillas.rubros, semillas.tiposDeLabor]).toEqual([[], [], [], []]);
  });
});
