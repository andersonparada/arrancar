import { describe, expect, it } from 'vitest';
import { entradaDeGlosario, GLOSARIO, type ClaveDeGlosario } from './glosario';

describe('glosario', () => {
  it('trae término y definición para cada clave', () => {
    for (const clave of Object.keys(GLOSARIO) as ClaveDeGlosario[]) {
      const entrada = entradaDeGlosario(clave);
      expect(entrada.termino.length).toBeGreaterThan(2);
      expect(entrada.definicion.endsWith('.')).toBe(true);
    }
  });

  it('todavía no trae términos fiscales (se suman con el contador)', () => {
    const claves = Object.keys(GLOSARIO).join(' ');
    expect(claves).not.toMatch(/\b(nit|iva|isr)\b|regimen|retenci|tipo-de-persona/);
  });
});
