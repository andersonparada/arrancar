import { describe, expect, it } from 'vitest';
import { debeAtraparTab, destinoDeTab, soloEnfocables } from './foco';

describe('destinoDeTab', () => {
  it('no hace nada si no hay elementos enfocables', () => expect(destinoDeTab(0, -1, false)).toBeNull());
  it('desde el título va al primero con Tab y al último con Mayús+Tab', () => {
    expect(destinoDeTab(3, -1, false)).toBe(0);
    expect(destinoDeTab(3, -1, true)).toBe(2);
  });
  it('da la vuelta al llegar al final o al principio', () => {
    expect(destinoDeTab(3, 2, false)).toBe(0);
    expect(destinoDeTab(3, 0, true)).toBe(2);
  });
  it('en medio deja seguir al navegador', () => {
    expect(destinoDeTab(3, 1, false)).toBeNull();
    expect(destinoDeTab(3, 1, true)).toBeNull();
  });
});

describe('soloEnfocables', () => {
  const elemento = (nombre: string, deshabilitado = false, visible = true) => ({
    nombre,
    matches: () => deshabilitado,
    getClientRects: () => ({ length: visible ? 1 : 0 }),
  });

  it('quita los deshabilitados y los ocultos y conserva el orden', () => {
    const lista = [elemento('a'), elemento('b', true), elemento('c', false, false), elemento('d')];
    expect(soloEnfocables(lista).map((e) => e.nombre)).toEqual(['a', 'd']);
  });
});

describe('debeAtraparTab', () => {
  it('atrapa con el foco dentro de la ventana o en el cuerpo', () => {
    expect(debeAtraparTab(true, false)).toBe(true);
    expect(debeAtraparTab(false, true)).toBe(true);
  });
  it('no atrapa con el foco en un panel teletransportado fuera de la ventana', () => {
    expect(debeAtraparTab(false, false)).toBe(false);
  });
});
