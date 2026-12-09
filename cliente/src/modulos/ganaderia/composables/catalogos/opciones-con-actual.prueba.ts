import { describe, expect, it } from 'vitest';
import { conOpcionActual } from './opciones-con-actual';

const opciones = [
  { valor: null, texto: 'Elija una opción' },
  { valor: 'a', texto: 'Alta Verapaz' },
  { valor: 'c', texto: 'Cobán' },
];

describe('opciones con la actual', () => {
  it('no cambia nada si el registro ya está en la lista o no tiene valor', () => {
    expect(conOpcionActual(opciones, 'a', 'Alta Verapaz')).toBe(opciones);
    expect(conOpcionActual(opciones, null, '')).toBe(opciones);
  });

  it('agrega la que quedó fuera de la lista, en su lugar por nombre y dejando la vacía primero', () => {
    const resultado = conOpcionActual(opciones, 'b', 'Bethel');
    expect(resultado.map((opcion) => opcion.texto)).toEqual(['Elija una opción', 'Alta Verapaz', 'Bethel', 'Cobán']);
  });
});
