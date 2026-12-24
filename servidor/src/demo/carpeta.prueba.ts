import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from './calendario.js';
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

  it('toma del calendario desde cuándo los jornales salen de Planilla', () => {
    const configuracion = configuracionDeInstalacion(calendarioDeLaDemo('2027-01-04', '2027-01-04'));
    expect(configuracion['cultivos.jornales.origen']).toBe('planilla');
    expect(configuracion['cultivos.jornales.origen_desde']).toBe('2026-11-02');
  });
});
