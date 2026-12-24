import { describe, expect, it } from 'vitest';
import { VENTANA_DEL_SAT_2046 } from './textos-del-sat-2046';
import { SECCION_DE_VENTAS, VENTANA_DEL_SAT_2237 } from './textos-del-sat-2237';

const TEXTOS = JSON.stringify([VENTANA_DEL_SAT_2046, VENTANA_DEL_SAT_2237, SECCION_DE_VENTAS]);

describe('textos de los formularios de la SAT', () => {
  it('no prometen lo que falta por programar ni traen notas de trabajo interno', () => {
    expect(TEXTOS).not.toMatch(/calculará|cuando esté disponible|captura|cuando Arrancar/i);
  });

  it('los dos dicen que son cifras de apoyo', () => {
    const apoyo = 'Son cifras de apoyo para llenar el formulario; revíselas con su contador.';

    expect([VENTANA_DEL_SAT_2046.apoyo, VENTANA_DEL_SAT_2237.apoyo]).toEqual([apoyo, apoyo]);
  });
});
