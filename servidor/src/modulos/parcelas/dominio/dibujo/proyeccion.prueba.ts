import { describe, expect, it } from 'vitest';
import { PUNTOS_DE_REFERENCIA } from './puntos-de-referencia.soporte.js';
import { desproyectar, proyectar } from './proyeccion.js';

describe('proyección Transversa de Mercator (GTM y UTM)', () => {
  /*
   * Publicados fuera del proyecto. La torre CN de Toronto está en el artículo de Wikipedia sobre UTM (zona 17, meridiano
   * -81°: 630084 m E, 4833438 m N); aquí se traslada al meridiano de la zona 16. El cuadrante de meridiano de WGS84 mide
   * 10,001,965.729 m: en el polo, el norte es ese largo por el factor de escala.
   */
  it('coincide con el punto publicado de la torre CN', () => {
    const punto = proyectar('utm16', [-87 + (-79.387139 + 81), 43.642567]);
    expect(Math.abs(punto.x - 630_084)).toBeLessThan(1);
    expect(Math.abs(punto.y - 4_833_438)).toBeLessThan(1);
  });

  it.each([
    ['utm15', -93, 0.9996],
    ['utm16', -87, 0.9996],
    ['gtm', -90.5, 0.9998],
  ] as const)('%s: del ecuador al polo mide el cuadrante publicado por su factor', (sistema, meridiano, factor) => {
    expect(proyectar(sistema, [meridiano, 0])).toEqual({ x: 500_000, y: 0 });
    expect(Math.abs(proyectar(sistema, [meridiano, 90]).y - factor * 10_001_965.729)).toBeLessThan(0.001);
  });

  it.each(PUNTOS_DE_REFERENCIA)('%s %o coincide a 1 mm con la referencia', (...[sistema, posicion, x, y]) => {
    const punto = proyectar(sistema, posicion);
    expect(Math.abs(punto.x - x)).toBeLessThan(0.001);
    expect(Math.abs(punto.y - y)).toBeLessThan(0.001);
  });

  it.each(PUNTOS_DE_REFERENCIA)('%s %o ida y vuelta', (sistema, posicion) => {
    const [longitud, latitud] = desproyectar(sistema, proyectar(sistema, posicion));
    expect(longitud).toBeCloseTo(posicion[0], 8);
    expect(latitud).toBeCloseTo(posicion[1], 8);
  });
});
