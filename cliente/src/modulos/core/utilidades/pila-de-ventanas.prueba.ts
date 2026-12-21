import { describe, expect, it } from 'vitest';
import { PilaDeVentanas } from './pila-de-ventanas';

describe('PilaDeVentanas', () => {
  it('con una sola ventana, esa es la de encima', () => {
    const pila = new PilaDeVentanas<string>();
    pila.abrir('a');
    expect(pila.esLaDeEncima('a')).toBe(true);
  });

  it('con dos ventanas solo responde la última abierta', () => {
    const pila = new PilaDeVentanas<string>();
    pila.abrir('formulario');
    pila.abrir('confirmacion');
    expect(pila.esLaDeEncima('formulario')).toBe(false);
    expect(pila.esLaDeEncima('confirmacion')).toBe(true);
  });

  it('al cerrar la de encima vuelve a responder la de abajo', () => {
    const pila = new PilaDeVentanas<string>();
    pila.abrir('formulario');
    pila.abrir('confirmacion');
    pila.cerrar('confirmacion');
    expect(pila.esLaDeEncima('formulario')).toBe(true);
  });

  it('cerrar la de abajo no le quita el turno a la de encima', () => {
    const pila = new PilaDeVentanas<string>();
    pila.abrir('a');
    pila.abrir('b');
    pila.cerrar('a');
    expect(pila.esLaDeEncima('b')).toBe(true);
  });

  it('reabrir una ventana la pone encima y cerrar una desconocida no rompe nada', () => {
    const pila = new PilaDeVentanas<string>();
    pila.abrir('a');
    pila.abrir('b');
    pila.abrir('a');
    pila.cerrar('zzz');
    expect(pila.esLaDeEncima('a')).toBe(true);
  });
});
