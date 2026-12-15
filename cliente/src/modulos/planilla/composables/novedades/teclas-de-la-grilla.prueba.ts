import { describe, expect, it } from 'vitest';
import { celdaSiguiente, pincelDeLaTecla } from './teclas-de-la-grilla';

const tamano = { filas: 3, columnas: 7 };

describe('celdaSiguiente', () => {
  it('se mueve con las flechas', () => {
    expect(celdaSiguiente({ fila: 1, columna: 1 }, 'ArrowRight', tamano)).toEqual({ fila: 1, columna: 2 });
    expect(celdaSiguiente({ fila: 1, columna: 1 }, 'ArrowUp', tamano)).toEqual({ fila: 0, columna: 1 });
  });

  it('no sale de la grilla', () => {
    expect(celdaSiguiente({ fila: 0, columna: 0 }, 'ArrowLeft', tamano)).toEqual({ fila: 0, columna: 0 });
    expect(celdaSiguiente({ fila: 2, columna: 6 }, 'ArrowDown', tamano)).toEqual({ fila: 2, columna: 6 });
  });

  it('Inicio y Fin van a los extremos de la fila; otra tecla no mueve', () => {
    expect(celdaSiguiente({ fila: 1, columna: 3 }, 'Home', tamano)).toEqual({ fila: 1, columna: 0 });
    expect(celdaSiguiente({ fila: 1, columna: 3 }, 'End', tamano)).toEqual({ fila: 1, columna: 6 });
    expect(celdaSiguiente({ fila: 1, columna: 3 }, 'a', tamano)).toEqual({ fila: 1, columna: 3 });
  });
});

describe('pincelDeLaTecla', () => {
  it('1, 2, F y Supr aplican su marca', () => {
    expect(pincelDeLaTecla('1')).toBe('dia');
    expect(pincelDeLaTecla('2')).toBe('medio');
    expect(pincelDeLaTecla('f')).toBe('ausencia');
    expect(pincelDeLaTecla('Delete')).toBe('borrar');
    expect(pincelDeLaTecla('x')).toBeNull();
  });
});
