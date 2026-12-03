import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import {
  altoDelCampoMm,
  camposEncimados,
  camposFueraDelPapel,
  ladosFueraDelPapel,
  limitesDeLaPosicion,
  toparEn,
} from './limites-del-papel';

describe('altoDelCampoMm', () => {
  it('es el tamaño en puntos por 0.3528 por 1.2', () => {
    expect(altoDelCampoMm(formatoDeEjemplo(), 'beneficiario')).toBeCloseTo(4.2336, 4);
  });

  it('usa la letra propia del campo', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.tamanoPt = 20;
    expect(altoDelCampoMm(formato, 'beneficiario')).toBeCloseTo(8.4672, 4);
  });
});

describe('limitesDeLaPosicion', () => {
  it('con el papel y el ancho del campo', () => {
    const limites = limitesDeLaPosicion(formatoDeEjemplo(), 'beneficiario');
    expect(limites).toMatchObject({ xMin: 0, yMin: 0, xMax: 70 });
    expect(limites?.yMax).toBeCloseTo(76 - 4.2336, 4);
  });

  it('el desplazamiento corre el tope de la derecha y el de la izquierda nunca baja de 0', () => {
    const formato = formatoDeEjemplo();
    formato.desplazamiento = { xMm: 3, yMm: 0 };
    expect(limitesDeLaPosicion(formato, 'beneficiario')).toMatchObject({ xMin: 0, xMax: 67 });
  });

  it('un campo más ancho que el papel manda el borde izquierdo', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.anchoMm = 300;
    expect(limitesDeLaPosicion(formato, 'beneficiario')).toMatchObject({ xMin: 0, xMax: 0 });
  });

  it('sin campo no hay límites', () => {
    expect(limitesDeLaPosicion(formatoDeEjemplo(), 'talonFecha')).toBeNull();
  });
});

describe('toparEn', () => {
  it('deja pasar lo que cabe y topa a un decimal hacia dentro', () => {
    expect(toparEn(10, 0, 70.93)).toBe(10);
    expect(toparEn(100, 0, 70.93)).toBe(70.9);
    expect(toparEn(-5, 0.04, 70)).toBe(0.1);
  });
});

describe('camposFueraDelPapel', () => {
  it('un formato que cabe no tiene problemas', () => {
    expect(camposFueraDelPapel(formatoDeEjemplo())).toEqual([]);
  });

  it('una posición negativa se marca fuera del papel aunque el desplazamiento la compense', () => {
    const formato = formatoDeEjemplo();
    formato.desplazamiento = { xMm: 3, yMm: 0 };
    formato.beneficiario.xMm = -2;
    expect(camposFueraDelPapel(formato)).toEqual([
      { clave: 'beneficiario', etiqueta: 'Beneficiario', lados: ['izquierda'] },
    ]);
  });

  it('dice qué campo y por qué lado', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.xMm = 100;
    formato.noNegociable.yMm = 75;
    expect(camposFueraDelPapel(formato)).toEqual([
      { clave: 'beneficiario', etiqueta: 'Beneficiario', lados: ['derecha'] },
      { clave: 'noNegociable', etiqueta: 'NO NEGOCIABLE', lados: ['abajo'] },
    ]);
  });

  it('cuenta el desplazamiento', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.xMm = 70;
    expect(camposFueraDelPapel(formato)).toEqual([]);
    formato.desplazamiento = { xMm: 1, yMm: -30 };
    expect(ladosFueraDelPapel(formato, 'beneficiario')).toEqual(['derecha', 'arriba']);
  });

  it('un campo invisible no cuenta', () => {
    const formato = formatoDeEjemplo();
    formato.beneficiario.xMm = 500;
    formato.beneficiario.visible = false;
    expect(camposFueraDelPapel(formato)).toEqual([]);
  });

  it('revisa también la segunda línea de las letras', () => {
    const formato = formatoDeEjemplo();
    formato.montoEnLetras.segundaLinea = { xMm: 25, yMm: 80, anchoMm: 145 };
    expect(camposFueraDelPapel(formato).map((fuera) => fuera.clave)).toEqual(['montoEnLetras.segundaLinea']);
  });
});

describe('camposEncimados', () => {
  it('el formato de ejemplo no tiene campos encimados', () => {
    expect(camposEncimados(formatoDeEjemplo())).toEqual([]);
  });

  it('avisa del par que se enciman', () => {
    const formato = formatoDeEjemplo();
    formato.montoEnNumeros.xMm = 100;
    const pares = camposEncimados(formato).map(([a, b]) => [a.clave, b.clave]);
    expect(pares).toEqual([['beneficiario', 'montoEnNumeros']]);
  });

  it('pegados borde con borde no se enciman', () => {
    const formato = formatoDeEjemplo();
    formato.montoEnNumeros.xMm = 130;
    expect(camposEncimados(formato)).toEqual([]);
  });

  it('una leyenda preimpresa no estorba', () => {
    const formato = formatoDeEjemplo();
    formato.noNegociable = { ...formato.noNegociable, xMm: 25, yMm: 24, preimpreso: true };
    expect(camposEncimados(formato)).toEqual([]);
  });
});
