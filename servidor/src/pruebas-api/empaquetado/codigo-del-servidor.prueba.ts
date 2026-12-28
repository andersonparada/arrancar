import { describe, expect, it } from 'vitest';
import {
  esDeLaAplicacion,
  importacionesDe,
  leerCodigo,
  pruebasQueNoExisten,
  repartirPruebas,
} from './codigo-del-servidor.js';

const indice = `import { a } from './a/modulo.js';\nexport const definicionesModulos = [a];\n`;

describe('importacionesDe', () => {
  it('halla las importaciones de archivos del servidor y omite las de tipos y las de paquetes', () => {
    const texto = [
      `import './entorno.js';`,
      `import { z } from 'zod';`,
      `import type { Tipo } from './tipo.js';`,
      `import {\n  uno,\n  dos,\n} from '../dominio/numeros.js';`,
      `export { tres } from './tres.js';`,
      `const tarde = await import('./tarde.js');`,
    ].join('\n');
    expect(importacionesDe('modulos/a/http/rutas.ts', texto)).toEqual([
      'modulos/a/http/entorno.ts',
      'modulos/a/dominio/numeros.ts',
      'modulos/a/http/tres.ts',
      'modulos/a/http/tarde.ts',
    ]);
  });
});

describe('repartirPruebas', () => {
  const codigo = new Map([
    ['modulos/indice.ts', indice],
    ['modulos/a/modulo.ts', 'export const a = {};\n'],
    ['modulos/a/repositorio.ts', `import { bd } from '../core/base-datos/conexion.js';\n`],
    ['modulos/a/repositorio.prueba.ts', `import { Repositorio } from './repositorio.js';\n`],
    ['modulos/a/suma.prueba.ts', `import { suma } from './suma.js';\nimport type { Pool } from 'pg';\n`],
    ['modulos/a/rls.prueba.ts', `import { bdPropietario } from '../core/base-datos/siembra.soporte.js';\n`],
    ['modulos/core/base-datos/siembra.soporte.ts', `import pg from 'pg';\n`],
    ['pruebas-api/soporte/app.ts', `import { definicionesModulos } from '../../modulos/indice.js';\n`],
    ['pruebas-api/a.api.prueba.ts', `import { crearApp } from './soporte/app.js';\n`],
    [
      'pruebas-api/b.api.prueba.ts',
      `import { crearApp } from './soporte/app.js';\nvi.mock('../modulos/a/modulo.js');\n`,
    ],
  ]);
  const reparto = repartirPruebas(codigo);

  it('empaqueta las que llegan al índice de módulos, aunque sea por un apoyo, y las que se conectan a la base', () => {
    expect(reparto.empaquetadas).toEqual(['modulos/a/rls.prueba.ts', 'pruebas-api/a.api.prueba.ts']);
  });

  it('aparta las que sustituyen módulos', () => {
    expect(reparto.conSustitutos).toEqual(['pruebas-api/b.api.prueba.ts']);
  });

  it.each([
    ['con tipo', `vi.mock<typeof import('./x.js')>('./x.js');\n`],
    ['al volver a cargar los módulos', 'vi.resetModules();\n'],
  ])('aparta las que sustituyen módulos %s, también desde un apoyo', (_caso, texto) => {
    const con = new Map([
      ...codigo,
      ['pruebas-api/soporte/doble.ts', texto],
      ['pruebas-api/c.api.prueba.ts', `import { crearApp } from './soporte/app.js';\nimport './soporte/doble.js';\n`],
    ]);
    expect(repartirPruebas(con).conSustitutos).toEqual(['pruebas-api/b.api.prueba.ts', 'pruebas-api/c.api.prueba.ts']);
  });
});

describe('pruebasQueNoExisten', () => {
  const codigo = new Map([
    ['modulos/a/suma.prueba.ts', ''],
    ['modulos/a/suma.ts', ''],
  ]);
  const hallar = (...pedidas: string[]) => pruebasQueNoExisten(codigo, pedidas, '/repo/servidor');

  it('acepta una prueba, una carpeta o un trozo de su ruta, también absoluta, con `./` o con línea', () => {
    expect(
      hallar(
        'src/modulos/a/suma.prueba.ts',
        './src/modulos/a/suma.prueba.ts:12',
        '/repo/servidor/src/modulos/a/suma.prueba.ts',
        'src/modulos/a',
        'suma.prueba.ts',
      ),
    ).toEqual([]);
  });

  it('no toma por rutas las opciones ni los otros filtros', () => {
    expect(hallar('run', '--config=otra.ts', '--maxWorkers', '3', 'suma')).toEqual([]);
  });

  it('dice las mal escritas y las que no son pruebas', () => {
    const malas = ['src/modulos/a/zuma.prueba.ts', 'src/modulos/b', 'src/modulos/a/suma.ts'];
    expect(hallar('src/modulos/a/suma.prueba.ts', ...malas)).toEqual(malas);
  });
});

describe('esDeLaAplicacion', () => {
  it.each([
    ['aplicacion.ts', true],
    ['modulos/terceros/modulo.ts', true],
    ['principal.ts', false],
    ['modulos/core/base-datos/sembrar.ts', false],
    ['modulos/core/respaldos/nube.ts', false],
    ['modulos/terceros/dominio/tercero.prueba.ts', false],
    ['modulos/core/base-datos/vaciar-tablas.soporte.ts', false],
    ['modulos/planilla/pruebas/dobles.ts', false],
    ['pruebas-api/soporte/escenarios.ts', false],
    ['../vitest.config.ts', false],
  ])('%s: %s', (ruta, esperado) => {
    expect(esDeLaAplicacion(ruta)).toBe(esperado);
  });

  it('la aplicación no importa apoyos de prueba ni guiones: si lo hiciera, habría dos copias de un módulo', () => {
    const codigo = leerCodigo();
    const ajenas = [...codigo].flatMap(([ruta, texto]) =>
      esDeLaAplicacion(ruta)
        ? importacionesDe(ruta, texto)
            .filter((importada) => codigo.has(importada) && !esDeLaAplicacion(importada))
            .map((importada) => `${ruta} importa ${importada}`)
        : [],
    );
    expect(ajenas).toEqual([]);
  });
});
