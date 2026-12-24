import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importacionesDe, leerCodigo } from '../pruebas-api/empaquetado/codigo-del-servidor.js';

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
