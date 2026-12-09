import { describe, expect, it } from 'vitest';
import { pestanaTrasLaTecla } from './navegacion-por-pestanas';

const claves = ['datos', 'linea'] as const;

describe('navegación por pestañas', () => {
  it('las flechas dan la vuelta y Inicio y Fin van a los extremos', () => {
    expect(pestanaTrasLaTecla(claves, 'linea', 'ArrowRight')).toBe('datos');
    expect(pestanaTrasLaTecla(claves, 'datos', 'ArrowLeft')).toBe('linea');
    expect(pestanaTrasLaTecla(claves, 'linea', 'Home')).toBe('datos');
    expect(pestanaTrasLaTecla(claves, 'datos', 'End')).toBe('linea');
  });

  it('otras teclas no cambian de pestaña', () => {
    expect(pestanaTrasLaTecla(claves, 'datos', 'a')).toBeNull();
  });
});
