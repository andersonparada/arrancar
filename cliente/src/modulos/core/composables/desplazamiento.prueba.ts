import { afterEach, describe, expect, it, vi } from 'vitest';
import { alinearColumnas, columnaPorEnsanchar, quedaPorVerALaDerecha } from './desplazamiento';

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

/**
 * Una caja con tres columnas, la última fija. Como el navegador, al medirla recorta lo deslizado si la tabla se encogió.
 */
function cajaDeMentira(clientWidth: number) {
  const fila: object[] = [];
  const celdas = [300, 300, 170].map((natural, indice) => ({
    style: { width: '', minWidth: '' },
    parentElement: { children: fila },
    get offsetWidth(): number {
      return parseFloat(this.style.width) || natural;
    },
    get offsetLeft(): number {
      return celdas.slice(0, indice).reduce((suma, celda) => suma + celda.offsetWidth, 0);
    },
  }));
  fila.push(...celdas);
  let deslizado = 0;
  const ancho = () => celdas.reduce((suma, celda) => suma + celda.offsetWidth, 0);
  const recortar = () => (deslizado = Math.min(deslizado, Math.max(0, ancho() - clientWidth)));
  return {
    clientWidth,
    get scrollWidth() {
      recortar();
      return ancho();
    },
    get scrollLeft() {
      return deslizado;
    },
    set scrollLeft(valor: number) {
      deslizado = valor;
      recortar();
    },
    querySelectorAll: () => celdas,
    querySelector: () => celdas[2],
    celdas,
  };
}

describe('volver a alinear no mueve la vista (3O1)', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('deja la tabla deslizada hasta el final, con la columna ensanchada', () => {
    vi.stubGlobal('getComputedStyle', () => ({ position: 'sticky' }));
    const caja = cajaDeMentira(650);
    const alinear = () => alinearColumnas(caja as unknown as HTMLElement);
    alinear();
    expect(caja.celdas[0]!.offsetWidth).toBe(480);
    caja.scrollLeft = caja.scrollWidth;
    const alFinal = caja.scrollLeft;
    alinear();
    expect(caja.scrollLeft).toBe(alFinal);
  });
});
