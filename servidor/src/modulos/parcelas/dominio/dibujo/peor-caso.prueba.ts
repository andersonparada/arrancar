import { describe, expect, it } from 'vitest';
import { dentado, rectangulo } from './figuras-de-prueba.soporte.js';
import {
  formaDelPlano,
  PARCELAS_POR_PLANO,
  recortarForma,
  VERTICES_POR_FIGURA_DEL_PLANO,
  VERTICES_POR_PLANO,
  verticesPorFigura,
} from './forma-del-plano.js';
import { medirDibujo } from './forma-de-dibujo.js';
import type { MultiPoligono } from './geometria.js';
import type { Posicion } from './proyeccion.js';

const vertices = ({ coordinates }: MultiPoligono): number =>
  coordinates.flat().reduce((suma, anillo) => suma + anillo.length - 1, 0);

const guardar = (partes: Posicion[][][]) =>
  medirDibujo({
    metodo: 'archivo',
    formatoDeArchivo: 'kml',
    sistemaDeOrigen: 'wgs84',
    hechoEl: '2026-02-01',
    realizadoPor: null,
    geometria: partes,
    esquinas: null,
    precision: null,
    errorDeCierreM: null,
    nombreDeArchivo: 'finca.kml',
    huellaDeArchivo: 'a'.repeat(64),
  });

const contorno = rectangulo({ x: -10, y: -10, ancho: 1020, alto: 500 });
const conCuatroHuecos = [contorno, ...[0, 100, 200, 300].map((y) => dentado({ y, vertices: 497 }))];

describe('la forma del plano con lo que más cuesta simplificar', () => {
  it('el tope cuenta todos los anillos: 4 huecos de 497 vértices no lo multiplican', () => {
    const guardado = guardar([conCuatroHuecos]);

    expect(guardado.vertices).toBe(1992);
    expect(vertices(guardado.geometriaDelPlano)).toBeLessThanOrEqual(VERTICES_POR_FIGURA_DEL_PLANO);
    expect(guardado.geometriaDelPlano.coordinates[0]).toHaveLength(5);
  });

  it('un anillo de 500 vértices queda bajo el tope y cerrado', () => {
    const forma = guardar([[dentado({ y: 0, vertices: 500 })]]).geometriaDelPlano;
    const anillo = forma.coordinates[0]![0]!;

    expect(vertices(forma)).toBeLessThanOrEqual(VERTICES_POR_FIGURA_DEL_PLANO);
    expect(anillo.at(-1)).toEqual(anillo[0]);
  });

  const triangulos = (partes: number, huecos: number): MultiPoligono => {
    const cerrado = [...contorno, contorno[0]!];
    const parte = (n: number) => Array.from({ length: n + 1 }, () => cerrado);
    return {
      type: 'MultiPolygon',
      coordinates: Array.from({ length: partes }, (_, i) => parte(i === 0 ? huecos : 0)),
    };
  };

  it('con 20 partes y 50 huecos caben todos como triángulo', () => {
    const forma = formaDelPlano(triangulos(20, 50));

    expect(forma.coordinates.flat()).toHaveLength(70);
    expect(vertices(forma)).toBeLessThanOrEqual(VERTICES_POR_FIGURA_DEL_PLANO);
  });

  it('con menos tope se quitan huecos antes que partes', () => {
    const forma = recortarForma(triangulos(8, 50), 30);

    expect(forma.coordinates).toHaveLength(8);
    expect(forma.coordinates.flat()).toHaveLength(10);
    expect(vertices(forma)).toBeLessThanOrEqual(30);
  });

  it('el reparto entre parcelas nunca pasa del tope de la finca', () => {
    for (const parcelas of [1, 40, 300, 301, PARCELAS_POR_PLANO]) {
      expect(verticesPorFigura(parcelas) * parcelas).toBeLessThanOrEqual(VERTICES_POR_PLANO);
      expect(verticesPorFigura(parcelas)).toBeGreaterThanOrEqual(30);
    }
  });
});
