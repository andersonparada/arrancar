import { describe, expect, it } from 'vitest';
import { CortePorCertificador, FALLOS_PARA_CORTAR, MINUTOS_DE_CORTE } from './corte-por-certificador.js';

describe('corte por certificador', () => {
  it('corta tras varios fallos seguidos, se reabre con el tiempo y un acierto lo limpia', () => {
    const corte = new CortePorCertificador();
    for (let i = 1; i < FALLOS_PARA_CORTAR; i += 1) corte.anotar('uno', true, 0);
    expect(corte.cortados(0)).toEqual([]);

    corte.anotar('uno', true, 0);
    expect(corte.cortados(0)).toEqual(['uno']);
    expect(corte.cortados(MINUTOS_DE_CORTE * 60_000 + 1)).toEqual([]);

    corte.anotar('uno', true, 1_000_000);
    expect(corte.cortados(1_000_000)).toEqual(['uno']);
    corte.anotar('uno', false);
    expect(corte.cortados(1_000_000)).toEqual([]);
  });
});
