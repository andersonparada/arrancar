import { describe, expect, it } from 'vitest';
import { avisosDelPlano, type FiguraDelPlano } from './avisos-del-plano.js';
import { rectangulo, type Rectangulo } from './figuras-de-prueba.soporte.js';
import { aGeoJson, limpiarFigura } from './geometria.js';

const figura = (codigo: string, forma: Rectangulo, madreId: string | null = null): FiguraDelPlano => ({
  parcelaId: codigo,
  madreId,
  codigo,
  precisionM: 5,
  geometria: aGeoJson(limpiarFigura([[rectangulo(forma)]])),
});
const base = { y: 0, ancho: 100, alto: 100 };

describe('avisos del plano', () => {
  it('dos vecinas que comparten lindero o se pasan menos que las precisiones no avisan', () => {
    const figuras = [
      figura('A', { ...base, x: 0 }),
      figura('B', { ...base, x: 100 }),
      figura('C', { ...base, x: 192 }),
    ];
    expect(avisosDelPlano(figuras).avisos).toEqual([]);
  });

  it('avisa la que se encima más que la suma de precisiones, también si la cubre por completo', () => {
    const encimadas = [figura('A', { ...base, x: 0 }), figura('B', { ...base, x: 60 })];
    expect(avisosDelPlano(encimadas).avisos).toEqual([{ parcelaId: 'A', mensaje: 'A se encima con B.' }]);
    const dentro = [figura('A', { ...base, x: 0 }), figura('B', { x: 30, y: 30, ancho: 30, alto: 30 })];
    expect(avisosDelPlano(dentro).avisos).toHaveLength(1);
  });

  it('avisa la hija que se sale de su madre y no la compara como vecina', () => {
    const madre = figura('M', { ...base, x: 0 });
    const dentro = figura('H1', { x: 10, y: 10, ancho: 40, alto: 40 }, 'M');
    const fuera = figura('H2', { x: 70, y: 10, ancho: 60, alto: 40 }, 'M');

    expect(avisosDelPlano([madre, dentro, fuera]).avisos).toEqual([{ parcelaId: 'H2', mensaje: 'H2 se sale de M.' }]);
  });

  it('con figuras enormes y encimadas se detiene en el presupuesto y dice que faltó revisar', () => {
    const dentado = Array.from(
      { length: 1000 },
      (_, i) => rectangulo({ x: i, y: i % 2 === 0 ? 0 : 50, ancho: 1, alto: 1 })[0]!,
    );
    const forma = [...dentado, ...rectangulo({ x: 0, y: 200, ancho: 1000, alto: 10 }).slice(2)];
    const geometria = { type: 'MultiPolygon' as const, coordinates: [[[...forma, forma[0]!]]] };
    const figuras = Array.from({ length: 60 }, (_, i) => ({ ...figura(`P${i}`, { ...base, x: 0 }), geometria }));
    const inicio = Date.now();

    expect(avisosDelPlano(figuras).revisionIncompleta).toBe(true);
    expect(Date.now() - inicio).toBeLessThan(5_000);
  });

  it('sin presupuesto no compara y lo dice', () => {
    const encimadas = [figura('A', { ...base, x: 0 }), figura('B', { ...base, x: 60 })];
    expect(avisosDelPlano(encimadas, 0)).toEqual({ avisos: [], revisionIncompleta: true });
  });
});
