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

const color = (nombre: string): string => new RegExp(`--color-${nombre}: (#[0-9a-f]{6});`).exec(ESTILOS)![1]!;

const canales = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const lineal = (canal: number): number => {
  const c = canal / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Luminancia relativa y contraste de WCAG 2. */
const luminancia = ([r, g, b]: number[]): number => 0.2126 * lineal(r!) + 0.7152 * lineal(g!) + 0.0722 * lineal(b!);
const contraste = (a: number[], b: number[]): number => {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (clara! + 0.05) / (oscura! + 0.05);
};

/** Un fondo con transparencia (`dark:bg-trigo-500/20`) como se ve sobre el de debajo. */
const mezcla = (encima: string, opacidad: number, debajo: string): number[] =>
  canales(encima).map((canal, i) => Math.round(canal * opacidad + canales(debajo)[i]! * (1 - opacidad)));

// `red-950` y `amber-950` son de la paleta de Tailwind, no del proyecto.
const ROJO_950 = '#460809';
const AMBAR_950 = '#461901';

/** Los fondos oscuros sobre los que hay texto secundario: página, tarjetas, filas al pasar y avisos. */
const fondos = (): [string, number[]][] => {
  const [pagina, tarjeta] = [color('tierra-900'), color('tierra-800')];
  return [
    ['tierra-900', canales(pagina)],
    ['tierra-800', canales(tarjeta)],
    ['tierra-800/60', mezcla(tarjeta, 0.6, pagina)],
    ['tierra-700', canales(color('tierra-700'))],
    ['campo-950', canales(color('campo-950'))],
    ['campo-900', canales(color('campo-900'))],
    ['red-950', canales(ROJO_950)],
    ['amber-950', canales(AMBAR_950)],
    ['trigo-500/10', mezcla(color('trigo-500'), 0.1, tarjeta)],
    ['trigo-500/20', mezcla(color('trigo-500'), 0.2, tarjeta)],
  ];
};

describe('el texto secundario', () => {
  const enOscuro = /html\.oscuro \.text-tierra-500[^{]*\{\s*--text-color-tierra-500: var\(--color-([a-z]+-\d+)\);/.exec(
    ESTILOS,
  )![1]!;

  it.each(fondos())('en oscuro se lee sobre %s (4.5 o más)', (_nombre, fondo) => {
    expect(contraste(canales(color(enOscuro)), fondo)).toBeGreaterThanOrEqual(4.5);
  });

  it('en claro no cambia', () => {
    expect(ESTILOS).toContain(`--text-color-tierra-500: ${color('tierra-500')};`);
  });
});
