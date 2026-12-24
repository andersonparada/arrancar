import { describe, expect, it } from 'vitest';
import { quedaPorVerALaDerecha } from './desplazamiento';

describe('tabla que se desliza de lado', () => {
  it('avisa mientras quede tabla a la derecha', () => {
    expect(quedaPorVerALaDerecha({ scrollLeft: 0, clientWidth: 1050, scrollWidth: 1600 })).toBe(true);
    expect(quedaPorVerALaDerecha({ scrollLeft: 300, clientWidth: 1050, scrollWidth: 1600 })).toBe(true);
  });

  it('no avisa si cabe entera o ya se llegó al final', () => {
    expect(quedaPorVerALaDerecha({ scrollLeft: 0, clientWidth: 1050, scrollWidth: 1050 })).toBe(false);
    expect(quedaPorVerALaDerecha({ scrollLeft: 549.5, clientWidth: 1050, scrollWidth: 1600 })).toBe(false);
  });
});
