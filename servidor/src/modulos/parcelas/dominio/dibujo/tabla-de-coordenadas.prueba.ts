import { describe, expect, it } from 'vitest';
import { cuadrado } from './figuras-de-prueba.soporte.js';
import { proyectar, type Posicion, type SistemaPlano } from './proyeccion.js';
import { leerTabla } from './tabla-de-coordenadas.js';

const forma = cuadrado(200);
const en = (sistema: SistemaPlano) => forma.map((posicion) => proyectar(sistema, posicion));
const punto: Posicion = forma[0]!;
const lectura = (sistema: SistemaPlano, lecturas: ReturnType<typeof leerTabla>) =>
  lecturas.find((l) => l.sistema === sistema)!;

describe('tabla de coordenadas', () => {
  it('lee las tres: la correcta queda junto a la parcela y da el área', () => {
    const gtm = lectura('gtm', leerTabla(en('gtm'), punto));

    expect(Number(gtm.figura.areaCalculadaM2)).toBeCloseTo(40_000, -2);
    expect(gtm.figura.distanciaM).toBeLessThan(300);
    expect(gtm).toMatchObject({ fueraDelPais: false, parecenInvertidas: false });
  });

  it('un UTM 15 leído como GTM se corre cientos de kilómetros', () => {
    const lecturas = leerTabla(en('utm15'), punto);

    expect(lectura('utm15', lecturas).figura.distanciaM).toBeLessThan(300);
    expect(lectura('gtm', lecturas).figura.distanciaM).toBeGreaterThan(200_000);
  });

  it('reconoce X e Y invertidas', () => {
    const volteadas = en('gtm').map(({ x, y }) => ({ x: y, y: x }));

    const gtm = lectura('gtm', leerTabla(volteadas, punto));

    expect(gtm).toMatchObject({ parecenInvertidas: true, fueraDelPais: true });
    expect(gtm.figura.problema).toMatch(/fuera de Guatemala/);
  });

  it('coordenadas locales o cifras enormes no caen en el país con ningún sistema', () => {
    for (const filas of [
      [
        { x: 1000, y: 1000 },
        { x: 1100, y: 1000 },
        { x: 1100, y: 1100 },
      ],
      [
        { x: 3_000_000, y: 3_000_000 },
        { x: -1_000_000, y: 0 },
        { x: 0, y: -1_000_000 },
      ],
    ]) {
      for (const leida of leerTabla(filas, null)) {
        expect(leida).toMatchObject({ fueraDelPais: true, parecenInvertidas: false });
        expect(leida.figura.geometria).toBeNull();
      }
    }
  });

  it('filas en desorden se cruzan y cada lectura lo dice', () => {
    const [a, b, c, d] = en('gtm');

    expect(lectura('gtm', leerTabla([a!, c!, b!, d!], punto)).figura.problema).toMatch(/cruza/);
  });
});
