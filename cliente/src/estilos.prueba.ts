// @ts-expect-error: el cliente no carga los tipos de Node, y la prueba corre en Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Los tonos propios (`campo`, `trigo`, `tierra`) solo existen si `estilos.css` los define: con uno que falta, Tailwind
 * no genera la clase y en modo oscuro queda texto claro sobre fondo claro.
 */

/** Se lee del disco: Vite entrega vacías las hojas de estilo en las pruebas. */
const ESTILOS: string = readFileSync(new URL('./estilos.css', import.meta.url), 'utf8');

const FUENTES = import.meta.glob<string>(['./**/*.{vue,ts}', '!./**/*.prueba.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const definidos = new Set([...ESTILOS.matchAll(/--color-((?:campo|trigo|tierra)-\d+):/g)].map((h) => h[1]));

const CLASE =
  /(?:bg|text|ring|border|outline|fill|stroke|divide|from|via|to|accent|caret|shadow|decoration)(?:-[trblxy])?-((?:campo|trigo|tierra)-\d+)\b/g;

describe('los tonos de la paleta', () => {
  it('toda clase de color usada tiene su tono definido', () => {
    expect(definidos.size).toBeGreaterThan(20);
    const sinDefinir = Object.entries(FUENTES).flatMap(([archivo, fuente]) =>
      [...fuente.matchAll(CLASE)].filter((h) => !definidos.has(h[1])).map((h) => `${archivo}: ${h[0]}`),
    );
    expect([...new Set(sinDefinir)]).toEqual([]);
  });
});
