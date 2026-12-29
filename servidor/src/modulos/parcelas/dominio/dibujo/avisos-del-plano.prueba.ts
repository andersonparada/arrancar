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
    expect(avisosDelPlano(figuras)).toEqual([]);
  });

  it('avisa la que se encima más que la suma de precisiones, también si la cubre por completo', () => {
    const encimadas = [figura('A', { ...base, x: 0 }), figura('B', { ...base, x: 60 })];
    expect(avisosDelPlano(encimadas)).toEqual([{ parcelaId: 'A', mensaje: 'A se encima con B.' }]);
    const dentro = [figura('A', { ...base, x: 0 }), figura('B', { x: 30, y: 30, ancho: 30, alto: 30 })];
    expect(avisosDelPlano(dentro)).toHaveLength(1);
  });

  it('avisa la hija que se sale de su madre y no la compara como vecina', () => {
    const madre = figura('M', { ...base, x: 0 });
    const dentro = figura('H1', { x: 10, y: 10, ancho: 40, alto: 40 }, 'M');
    const fuera = figura('H2', { x: 70, y: 10, ancho: 60, alto: 40 }, 'M');

    expect(avisosDelPlano([madre, dentro, fuera])).toEqual([{ parcelaId: 'H2', mensaje: 'H2 se sale de M.' }]);
  });
});
