import { describe, expect, it } from 'vitest';
import { pestanaTrasLaTecla } from './pestanas';

const claves = ['a', 'b'] as const;

describe('pestañas con el teclado', () => {
  it('las flechas dan la vuelta y Inicio y Fin van a los extremos', () => {
    expect(pestanaTrasLaTecla(claves, 'b', 'ArrowRight')).toBe('a');
    expect(pestanaTrasLaTecla(claves, 'a', 'ArrowLeft')).toBe('b');
    expect(pestanaTrasLaTecla(claves, 'b', 'Home')).toBe('a');
    expect(pestanaTrasLaTecla(claves, 'a', 'End')).toBe('b');
  });

  it('otra tecla no cambia de pestaña', () => {
    expect(pestanaTrasLaTecla(claves, 'a', 'Enter')).toBeNull();
  });
});
