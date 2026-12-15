import { describe, expect, it } from 'vitest';
import { disposicionDeNombre } from './enviar-documento.js';

describe('disposicionDeNombre', () => {
  it('manda tal cual un nombre seguro', () => {
    expect(disposicionDeNombre('acta-de-baja.pdf')).toBe('filename="acta-de-baja.pdf"');
  });

  it('codifica con RFC 5987 un nombre con tildes, comillas o saltos de línea', () => {
    const texto = disposicionDeNombre('acta "ñandú"\r\n.pdf');
    expect(texto).toBe(`filename="acta___and____.pdf"; filename*=UTF-8''acta%20%22%C3%B1and%C3%BA%22%0D%0A.pdf`);
    expect(texto).not.toMatch(/[\r\n]/);
  });

  it('codifica también el apóstrofo y los paréntesis', () => {
    expect(disposicionDeNombre("a'(b)*.pdf")).toContain("filename*=UTF-8''a%27%28b%29%2A.pdf");
  });
});
