import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { configuracionDeInstalacion, exigirCarpetaDeDemo } from './carpeta.js';
import { BarreraDeDemo, CARPETA_DE_DEMO, CARPETA_DEL_SERVIDOR } from './entorno.js';

describe('la carpeta de la demo', () => {
  it('B7: solo se borra la propia', () => {
    expect(exigirCarpetaDeDemo(CARPETA_DE_DEMO)).toBe(CARPETA_DE_DEMO);
    const ajenas = [
      CARPETA_DEL_SERVIDOR,
      resolve(CARPETA_DEL_SERVIDOR, 'almacenamiento'),
      `${CARPETA_DE_DEMO}/..`,
      '/',
    ];
    for (const ajena of ajenas) expect(() => exigirCarpetaDeDemo(ajena)).toThrow(BarreraDeDemo);
  });

  it('PL-11c: el origen de los jornales no va en la instalación, que no arrancaría con esa clave', () => {
    const claves = Object.keys(configuracionDeInstalacion());
    expect(claves.filter((clave) => clave.startsWith('cultivos.'))).toEqual([]);
  });
});
