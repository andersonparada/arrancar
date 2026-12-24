import { describe, expect, it } from 'vitest';
import { columnaPorEnsanchar, quedaPorVerALaDerecha } from './desplazamiento';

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

describe('la columna fija no corta a medias la anterior (3O1)', () => {
  const columnas = [
    { inicio: 0, ancho: 160 },
    { inicio: 160, ancho: 180 },
    { inicio: 340, ancho: 200 },
  ];

  it('ensancha la última que cabe entera hasta donde empieza lo tapado', () => {
    expect(columnaPorEnsanchar(columnas, 400)).toEqual({ indice: 1, ancho: 240 });
  });

  it('no toca nada si el corte cae justo entre columnas o caben todas', () => {
    expect(columnaPorEnsanchar(columnas, 340)).toBeNull();
    expect(columnaPorEnsanchar(columnas, 900)).toBeNull();
    expect(columnaPorEnsanchar(columnas, 100)).toBeNull();
  });
});
