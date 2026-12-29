import { describe, expect, it } from 'vitest';
import { ArchivoConDemasiadasFiguras, ArchivoSinFiguras } from './errores-de-archivo.js';
import { revisarFigura, type FiguraCruda } from './figura-leida.js';
import { cuadrado } from './figuras-de-prueba.soporte.js';
import { textoPlano } from './texto-plano.js';
import { exigirTopesDeArchivo, verticesDe } from './topes-de-archivo.js';
import type { Posicion } from './proyeccion.js';

const cruda = (cambios: Partial<FiguraCruda> = {}): FiguraCruda => ({
  nombre: 'Lote',
  partes: [[cuadrado(100)]],
  seCerro: false,
  problema: null,
  ...cambios,
});

/** Un contorno de `n` puntos, sin cerrar: para contar, no hace falta que sea simple. */
const puntos = (n: number): Posicion[] => Array.from({ length: n }, (_, i) => [-90.5 + i * 1e-5, 14.6]);

describe('figura leída', () => {
  it('mide la figura y su distancia al punto de la parcela', () => {
    const figura = revisarFigura(cruda(), cuadrado(100)[0]!);

    expect(Number(figura.areaCalculadaM2)).toBeCloseTo(10_000, -1);
    expect(figura).toMatchObject({ problema: null, vertices: 4 });
    expect(figura.distanciaM).toBeGreaterThan(60);
    expect(figura.distanciaM).toBeLessThan(80);
    expect(revisarFigura(cruda(), null).distanciaM).toBeNull();
  });

  it('una figura mala lleva su problema, sin medidas', () => {
    const fuera = revisarFigura(
      cruda({
        partes: [
          [
            [
              [10, 10],
              [11, 10],
              [11, 11],
            ],
          ],
        ],
      }),
      null,
    );
    const ilegible = revisarFigura(cruda({ problema: 'Ilegible.' }), null);

    expect(fuera).toMatchObject({ geometria: null, areaCalculadaM2: null });
    expect(fuera.problema).toMatch(/fuera de Guatemala/);
    expect(ilegible.problema).toBe('Ilegible.');
  });
});

describe('topes de un archivo', () => {
  it('cuenta los vértices sin el punto de cierre', () => {
    const cerrado = [...cuadrado(10), cuadrado(10)[0]!];

    expect(verticesDe(cruda({ partes: [[cerrado]] }))).toBe(4);
  });

  it('admite 2,000 por figura y 10,000 en total; uno más rechaza el archivo entero', () => {
    const de = (n: number) => cruda({ partes: [[puntos(n)]] });

    expect(() => exigirTopesDeArchivo(Array.from({ length: 5 }, () => de(2000)))).not.toThrow();
    expect(() => exigirTopesDeArchivo([de(2001)])).toThrow(ArchivoConDemasiadasFiguras);
    expect(() => exigirTopesDeArchivo([...Array.from({ length: 5 }, () => de(2000)), de(1)])).toThrow(/en total/);
    expect(() => exigirTopesDeArchivo(Array.from({ length: 201 }, () => de(3)))).toThrow(/200 figuras/);
    expect(() => exigirTopesDeArchivo([])).toThrow(ArchivoSinFiguras);
  });
});

describe('texto plano', () => {
  it('quita controles y cambios de dirección, recorta y deja nulo lo vacío', () => {
    expect(textoPlano('  Lote\u202E \u0007del\nrío\u2066 ', 80)).toBe('Lote del río');
    expect(textoPlano('a'.repeat(100), 80)).toHaveLength(80);
    expect(textoPlano('\u202E ', 80)).toBeNull();
  });
});
