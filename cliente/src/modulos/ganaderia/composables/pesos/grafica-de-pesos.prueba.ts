import { describe, expect, it } from 'vitest';
import { calcularGrafica } from './grafica-de-pesos';

const medidas = { ancho: 100, alto: 50, margen: { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 } };

describe('gráfica de pesos', () => {
  it('reparte las fechas a escala real y sube con el peso', () => {
    const g = calcularGrafica(
      [
        { fecha: '2026-01-01', pesoKg: 100 },
        { fecha: '2026-01-11', pesoKg: 150 },
        { fecha: '2026-01-21', pesoKg: 200 },
      ],
      null,
      medidas,
    );
    expect(g.puntos.map((p) => p.x)).toEqual([0, 50, 100]);
    const [a, b, c] = g.puntos;
    expect(a!.y).toBeGreaterThan(b!.y);
    expect(b!.y).toBeGreaterThan(c!.y);
    expect(g.yDeLaMeta).toBeNull();
  });

  it('con un solo punto lo deja al centro', () => {
    const g = calcularGrafica([{ fecha: '2026-01-01', pesoKg: 300 }], null, medidas);
    expect(g.puntos[0]?.x).toBe(50);
    expect(g.linea).toBe(`50,${g.puntos[0]?.y}`);
  });

  it('la meta entra en la escala aunque supere a los pesos', () => {
    const g = calcularGrafica([{ fecha: '2026-01-01', pesoKg: 300 }], 450, medidas);
    expect(g.maximoKg).toBeGreaterThan(450);
    expect(g.yDeLaMeta).toBeLessThan(g.puntos[0]?.y ?? 0);
  });

  it('sin puntos no falla', () => {
    expect(calcularGrafica([], null, medidas).puntos).toEqual([]);
  });
});
