import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importacionesDe, leerCodigo } from '../pruebas-api/empaquetado/codigo-del-servidor.js';

/** Lo que se carga al arrancar una orden, sin la importación diferida que se hace ya con el entorno puesto. */
function importadasAlArrancar(desde: string): Set<string> {
  const codigo = leerCodigo();
  const cargadas = new Set([desde]);
  for (const ruta of cargadas) {
    const texto = (codigo.get(ruta) ?? '').replaceAll("await import('./en-la-base.js')", '');
    for (const importada of importacionesDe(ruta, texto)) cargadas.add(importada);
  }
  return cargadas;
}

describe('las órdenes de la demo', () => {
  it('no leen la configuración ni abren conexiones antes de poner el entorno de la demo', () => {
    const cargadas = importadasAlArrancar('demo/comando.ts');
    expect(cargadas).toContain('demo/ordenes.ts');
    expect(cargadas).toContain('demo/servir.ts');
    expect(cargadas).not.toContain('configuracion.ts');
    expect(cargadas).not.toContain('modulos/core/base-datos/conexion.ts');
  });
});

/** B6: la demo no llega a `dist` ni a la imagen de producción. */
describe('la demo queda fuera de la aplicación', () => {
  it('la construcción la excluye', () => {
    const ruta = new URL('../../tsconfig.construccion.json', import.meta.url);
    const { exclude } = JSON.parse(readFileSync(ruta, 'utf8')) as { exclude: string[] };
    expect(exclude).toContain('src/demo');
  });

  it('nada de fuera la importa', () => {
    const intrusos = [...leerCodigo()]
      .filter(([ruta]) => !ruta.startsWith('demo/'))
      .filter(([ruta, texto]) => importacionesDe(ruta, texto).some((importada) => importada.startsWith('demo/')))
      .map(([ruta]) => ruta);
    expect(intrusos).toEqual([]);
  });
});
