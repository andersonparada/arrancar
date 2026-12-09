import { describe, expect, it } from 'vitest';
import { FORMA_DE_HUELLA, huellaDelFormato, jsonCanonico } from './huella-del-formato.js';

describe('jsonCanonico (RFC 8785)', () => {
  it('ordena las llaves, sin espacios, sin importar el orden de entrada', () => {
    expect(jsonCanonico({ b: 1, a: { d: null, c: true } })).toBe('{"a":{"c":true,"d":null},"b":1}');
    expect(jsonCanonico({ a: 1, b: 2 })).toBe(jsonCanonico({ b: 2, a: 1 }));
  });

  it('escribe 10 y 10.0 igual, y los textos como JSON', () => {
    expect(jsonCanonico({ x: 10.0 })).toBe('{"x":10}');
    expect(jsonCanonico({ x: 215.9, t: 'a"b\n' })).toBe('{"t":"a\\"b\\n","x":215.9}');
  });

  it('ordena por unidades UTF-16, no por punto de código', () => {
    const texto = jsonCanonico({ '€': 1, '😀': 2, דּ: 3 });
    expect(texto).toBe('{"€":1,"😀":2,"דּ":3}');
  });
});

describe('huellaDelFormato', () => {
  it('lleva v1: y un sha-256, estable y distinta si cambia un valor', () => {
    const base = { papel: { anchoMm: 175, altoMm: 76 }, letra: 'monoespaciada' };

    expect(huellaDelFormato(base)).toMatch(FORMA_DE_HUELLA);
    expect(huellaDelFormato(base)).toBe(
      huellaDelFormato({ letra: 'monoespaciada', papel: { altoMm: 76, anchoMm: 175 } }),
    );
    expect(huellaDelFormato(base)).not.toBe(huellaDelFormato({ ...base, letra: 'otra' }));
  });
});
