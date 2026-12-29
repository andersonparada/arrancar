import { describe, expect, it } from 'vitest';
import { DibujoConLadosCruzados, DibujoFueraDeGuatemala, DibujoInvalido } from './errores-de-dibujo.js';
import { aGeoJson, limpiarFigura } from './geometria.js';
import { margenDeEsquinas, margenDeRecorrido, medidas } from './medidas.js';
import { indicesSimplificados } from './simplificacion.js';
import { cuadrado, rectangulo } from './figuras-de-prueba.soporte.js';

/** Lado de un cuadrado de 1 manzana (10,000 varas² de 0.835905 m). */
const LADO_DE_MANZANA = 83.5905;

describe('limpieza y validación de la forma', () => {
  it('calcula área y perímetro en GTM', () => {
    const { areaM2, perimetroM } = medidas(limpiarFigura([[cuadrado(100)]]));
    expect(areaM2).toBeCloseTo(10_000, -1);
    expect(perimetroM).toBeCloseTo(400, 1);
  });

  it('quita los repetidos, cierra y ordena el contorno en sentido antihorario', () => {
    const [a, b, c, d] = cuadrado(100);
    const figura = limpiarFigura([[[a!, d!, d!, c!, b!, a!]]]);
    expect(figura.vertices).toBe(4);
    expect(aGeoJson(figura).coordinates[0]![0]).toEqual(
      [a, b, c, d, a].map((p) => p!.map((v) => Math.round(v * 1e7) / 1e7)),
    );
  });

  it('rechaza lados cruzados y dice cuáles', () => {
    const [a, b, c, d] = cuadrado(100);
    expect(() => limpiarFigura([[[a!, b!, d!, c!]]])).toThrow(DibujoConLadosCruzados);
    expect(() => limpiarFigura([[[a!, b!, d!, c!]]])).toThrow(/lado 2 cruza al 4/);
  });

  it('rechaza menos de tres esquinas distintas y puntos fuera de Guatemala', () => {
    const [a, b] = cuadrado(100);
    expect(() => limpiarFigura([[[a!, b!, b!, a!]]])).toThrow(DibujoInvalido);
    expect(() => limpiarFigura([[[[14.6, -90.5], a!, b!]]])).toThrow(DibujoFueraDeGuatemala);
  });

  it('resta los huecos y rechaza el que sale del contorno o se encima con otro', () => {
    const contorno = cuadrado(100);
    const hueco = rectangulo({ x: 10, y: 10, ancho: 20, alto: 20 });
    expect(medidas(limpiarFigura([[contorno, hueco]])).areaM2).toBeCloseTo(9600, -1);
    expect(() => limpiarFigura([[contorno, rectangulo({ x: 90, y: 90, ancho: 20, alto: 20 })]])).toThrow(/dentro/);
    expect(() => limpiarFigura([[contorno, hueco, rectangulo({ x: 20, y: 20, ancho: 20, alto: 20 })]])).toThrow(
      /enciman/,
    );
  });

  it('acepta partes separadas y rechaza las encimadas', () => {
    const lejos = rectangulo({ x: 200, y: 0, ancho: 50, alto: 50 });
    expect(medidas(limpiarFigura([[cuadrado(100)], [lejos]])).areaM2).toBeCloseTo(12_500, -1);
    const dentro = rectangulo({ x: 10, y: 10, ancho: 5, alto: 5 });
    expect(() => limpiarFigura([[cuadrado(100)], [dentro]])).toThrow(/enciman/);
  });

  it('simplifica a un metro sin perder las esquinas', () => {
    const figura = limpiarFigura([
      [[...cuadrado(100), ...rectangulo({ x: -0.3, y: 50, ancho: 0, alto: 0 }).slice(0, 1)]],
    ]);
    expect(indicesSimplificados(figura.partes[0]![0]!.plano, 1)).toEqual([0, 1, 2, 3]);
  });
});

describe('margen al 95 %', () => {
  const margenPorcentual = (lado: number) => {
    const figura = limpiarFigura([[cuadrado(lado)]]);
    return (margenDeEsquinas(figura.partes[0]![0]!.plano, [5, 5, 5, 5]) / medidas(figura).areaM2) * 100;
  };

  it('con 5 m da 11 % en 1 manzana, 3.5 % en 10 y 1.4 % en 1 caballería', () => {
    expect(margenPorcentual(LADO_DE_MANZANA)).toBeCloseTo(11, 0);
    expect(margenPorcentual(LADO_DE_MANZANA * Math.sqrt(10))).toBeCloseTo(3.5, 1);
    expect(margenPorcentual(LADO_DE_MANZANA * Math.sqrt(64.5816))).toBeCloseTo(1.4, 1);
  });

  it('en recorrido toma un vértice cada 120 m: 3 % en 10 manzanas', () => {
    const figura = limpiarFigura([[cuadrado(LADO_DE_MANZANA * Math.sqrt(10))]]);
    const margen = margenDeRecorrido(figura.partes[0]![0]!.plano, 5);
    expect((margen / medidas(figura).areaM2) * 100).toBeCloseTo(3, 0);
  });
});
