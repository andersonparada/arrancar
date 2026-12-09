import { describe, expect, it } from 'vitest';
import { accionDeTecla, esDestinoDeEscritura, pasoDeLaCruz, type TeclaPulsada } from './teclas-del-editor';

const tecla = (key: string, extra: Partial<TeclaPulsada> = {}): TeclaPulsada => ({
  key,
  shiftKey: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...extra,
});
const reposo = { arrastrando: false };

describe('accionDeTecla', () => {
  it('las flechas mueven 0.5 mm', () => {
    expect(accionDeTecla(tecla('ArrowRight'), reposo)).toEqual({ tipo: 'mover', dxMm: 0.5, dyMm: 0 });
    expect(accionDeTecla(tecla('ArrowLeft'), reposo)).toEqual({ tipo: 'mover', dxMm: -0.5, dyMm: 0 });
    expect(accionDeTecla(tecla('ArrowUp'), reposo)).toEqual({ tipo: 'mover', dxMm: 0, dyMm: -0.5 });
    expect(accionDeTecla(tecla('ArrowDown'), reposo)).toEqual({ tipo: 'mover', dxMm: 0, dyMm: 0.5 });
  });

  it('con Mayús mueven 5 mm', () => {
    expect(accionDeTecla(tecla('ArrowDown', { shiftKey: true }), reposo)).toEqual({
      tipo: 'mover',
      dxMm: 0,
      dyMm: 5,
    });
  });

  it('Alt y izquierda o derecha cambian el ancho; arriba y abajo no hacen nada', () => {
    expect(accionDeTecla(tecla('ArrowRight', { altKey: true }), reposo)).toEqual({ tipo: 'ancho', dMm: 0.5 });
    expect(accionDeTecla(tecla('ArrowLeft', { altKey: true }), reposo)).toEqual({ tipo: 'ancho', dMm: -0.5 });
    expect(accionDeTecla(tecla('ArrowUp', { altKey: true }), reposo)).toBeNull();
  });

  it('Ctrl+Z deshace; Ctrl+Mayús+Z y Ctrl+Y rehacen (también con ⌘)', () => {
    expect(accionDeTecla(tecla('z', { ctrlKey: true }), reposo)).toEqual({ tipo: 'deshacer' });
    expect(accionDeTecla(tecla('z', { metaKey: true }), reposo)).toEqual({ tipo: 'deshacer' });
    expect(accionDeTecla(tecla('Z', { ctrlKey: true, shiftKey: true }), reposo)).toEqual({ tipo: 'rehacer' });
    expect(accionDeTecla(tecla('y', { ctrlKey: true }), reposo)).toEqual({ tipo: 'rehacer' });
  });

  it('Ctrl con otra letra o con flecha no es del editor', () => {
    expect(accionDeTecla(tecla('c', { ctrlKey: true }), reposo)).toBeNull();
    expect(accionDeTecla(tecla('ArrowLeft', { ctrlKey: true }), reposo)).toBeNull();
  });

  it('Esc cancela el arrastre o, si no hay, vuelve al marco', () => {
    expect(accionDeTecla(tecla('Escape'), { arrastrando: true })).toEqual({ tipo: 'cancelarArrastre' });
    expect(accionDeTecla(tecla('Escape'), reposo)).toEqual({ tipo: 'volverAlMarco' });
  });

  it('Enter lleva al panel', () => {
    expect(accionDeTecla(tecla('Enter'), reposo)).toEqual({ tipo: 'irAlPanel' });
  });

  it('las demás teclas se dejan al navegador', () => {
    expect(accionDeTecla(tecla('Tab'), reposo)).toBeNull();
    expect(accionDeTecla(tecla('a'), reposo)).toBeNull();
  });
});

describe('esDestinoDeEscritura', () => {
  it('campos de texto, listas y elementos editables', () => {
    expect(esDestinoDeEscritura({ tagName: 'INPUT' })).toBe(true);
    expect(esDestinoDeEscritura({ tagName: 'textarea' })).toBe(true);
    expect(esDestinoDeEscritura({ tagName: 'SELECT' })).toBe(true);
    expect(esDestinoDeEscritura({ tagName: 'DIV', isContentEditable: true })).toBe(true);
  });

  it('un marco (botón) o nada no lo son', () => {
    expect(esDestinoDeEscritura({ tagName: 'BUTTON' })).toBe(false);
    expect(esDestinoDeEscritura(null)).toBe(false);
  });
});

describe('pasoDeLaCruz', () => {
  it('0.5 mm, o 5 mm con el interruptor', () => {
    expect(pasoDeLaCruz(false)).toBe(0.5);
    expect(pasoDeLaCruz(true)).toBe(5);
  });
});
