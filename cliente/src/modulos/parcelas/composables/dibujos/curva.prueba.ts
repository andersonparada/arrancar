import { describe, expect, it } from 'vitest';
import type { Posicion } from '../../servicios/dibujos.api';
import { caminataNueva, cerrar, contornoDe, dibujoDeLaCaminata, marcar, puedeCerrar, type Caminata } from './caminata';
import type { EsquinaLeida, Lectura } from './captura';
import { curvaNueva, leerEnCurva, type Curva } from './curva';
import { areaM2, margenDeRecorridoM2 } from './figura';
import { desproyectar, proyectar } from './proyeccion';

const ORIGEN = proyectar('gtm', [-90.5, 14.6]);
const en = (x: number, y: number): Posicion => desproyectar('gtm', { x: ORIGEN.x + x, y: ORIGEN.y + y });
const lectura = (x: number, y: number, precisionM = 5): Lectura => {
  const [longitud, latitud] = en(x, y);
  return { longitud, latitud, precisionM };
};
const esquina = (x: number, y: number): EsquinaLeida => ({ posicion: en(x, y), precisionM: 5, lecturas: 20 });
const ENVIO = { claveDeIdempotencia: 'k', hechoEl: '2026-12-28' };
const caminar = (curva: Curva, puntos: [number, number][]) =>
  puntos.reduce((actual, [x, y]) => leerEnCurva(actual, lectura(x, y), 1), curva);

describe('lado curvo', () => {
  it('graba un punto cada 5 m o más e ignora las lecturas malas', () => {
    const curva = caminar(curvaNueva(), [
      [0, 10],
      [0, 12],
      [0, 20],
    ]);
    expect(curva.puntos).toHaveLength(2);
    expect(leerEnCurva(curva, lectura(0, 40, 45), 1)).toBe(curva);
  });

  it('más de 10 segundos sin lectura, o volver de una pausa, es un corte y no se une solo', () => {
    const curva = caminar(curvaNueva(), [[0, 10]]);
    for (const segundos of [11, null]) {
      const cortada = leerEnCurva(curva, lectura(0, 90), segundos);
      expect(cortada).toMatchObject({ estado: 'cortada', puntos: curva.puntos });
      expect(leerEnCurva(cortada, lectura(0, 95), 1)).toBe(cortada);
    }
  });

  it('con un lado curvo se envía como mixto, con su precisión y sin esquinas', () => {
    let caminata: Caminata = marcar(marcar(caminataNueva(), esquina(0, 0)), esquina(100, 0));
    caminata = { ...caminata, curva: caminar(curvaNueva(), [[120, 50]]) };
    caminata = cerrar(marcar(caminata, esquina(100, 100)), esquina(1, 0));
    const dibujo = dibujoDeLaCaminata(caminata, ENVIO);

    expect(dibujo).toMatchObject({ metodo: 'mixto', esquinas: null, precision: { tipicaM: 5, peorM: 5 } });
    expect(dibujo.geometria[0]![0]).toHaveLength(4);
  });

  it('una orilla que regresa a la única esquina ya se puede cerrar y va como recorrido', () => {
    let caminata = marcar(caminataNueva(), esquina(0, 0));
    expect(puedeCerrar(caminata)).toBe(false);
    caminata = {
      ...caminata,
      curva: caminar(curvaNueva(), [
        [100, 0],
        [100, 100],
        [0, 100],
      ]),
    };
    expect(puedeCerrar(caminata)).toBe(true);
    const cerrada = cerrar(caminata, esquina(0, 0));

    expect(contornoDe(cerrada)).toHaveLength(4);
    expect(dibujoDeLaCaminata(cerrada, ENVIO).metodo).toBe('recorrido');
  });

  it('el margen de un recorrido toma un vértice cada 120 m, como el servidor', () => {
    const cuadrado = [en(0, 0), en(264, 0), en(264, 264), en(0, 264)];
    const porciento = (margenDeRecorridoM2(cuadrado, 5) / areaM2(cuadrado)) * 100;

    expect(porciento).toBeGreaterThan(2);
    expect(porciento).toBeLessThan(5);
  });
});
