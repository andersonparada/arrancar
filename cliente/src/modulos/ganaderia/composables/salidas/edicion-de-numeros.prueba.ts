import { describe, expect, it } from 'vitest';
import {
  cuantosAnimales,
  erroresDeGuia,
  estaMalEscrito,
  frasePorSexo,
  numeroPositivoONulo,
} from './edicion-de-numeros';

describe('numeroPositivoONulo', () => {
  it('acepta punto y coma decimal y respeta los decimales', () => {
    expect(numeroPositivoONulo('12,5', 2)).toBe('12.5');
    expect(numeroPositivoONulo('12.345', 2)).toBeNull();
  });
  it('rechaza vacío, cero y texto', () => {
    expect(numeroPositivoONulo('', 2)).toBeNull();
    expect(numeroPositivoONulo('0', 2)).toBeNull();
    expect(numeroPositivoONulo('abc', 2)).toBeNull();
  });
});

describe('estaMalEscrito', () => {
  it('lo vacío no está mal escrito; lo inválido sí', () => {
    expect(estaMalEscrito('  ', 2)).toBe(false);
    expect(estaMalEscrito('-3', 2)).toBe(true);
    expect(estaMalEscrito('3', 2)).toBe(false);
  });
});

describe('erroresDeGuia', () => {
  it('pide el número si hay fecha y limita a 40 letras', () => {
    expect(erroresDeGuia('', '2026-01-01').guiaDeMovilizacion).toBeDefined();
    expect(erroresDeGuia('x'.repeat(41), '').guiaDeMovilizacion).toBeDefined();
    expect(erroresDeGuia('G-1', '2026-01-01')).toEqual({});
  });
});

describe('frases', () => {
  it('dice los sexos y la cantidad en singular y plural', () => {
    expect(frasePorSexo(1, 0)).toBe('1 hembra');
    expect(frasePorSexo(8, 4)).toBe('8 hembras y 4 machos');
    expect(cuantosAnimales(1)).toBe('1 animal');
    expect(cuantosAnimales(3)).toBe('3 animales');
  });
});
