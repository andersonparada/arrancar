import { describe, expect, it } from 'vitest';
import { PUNTOS_DE_REFERENCIA } from './puntos-de-referencia.soporte.js';
import { desproyectar, proyectar } from './proyeccion.js';

describe('proyección Transversa de Mercator (GTM y UTM)', () => {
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
