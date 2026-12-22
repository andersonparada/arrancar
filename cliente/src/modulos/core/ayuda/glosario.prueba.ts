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

  it('trae los términos fiscales, que validó el contador', () => {
    for (const clave of [
      'nit',
      'tipo-de-persona',
      'regimen-de-iva',
      'regimen-de-isr',
      'agente-de-retencion',
      'contabilidad-completa',
    ]) {
      expect(Object.keys(GLOSARIO)).toContain(clave);
    }
  });

  it('el glosario no lleva cifras de ley ni supone que la empresa es agente de retención', () => {
    const texto = Object.values(GLOSARIO)
      .map((entrada) => entrada.definicion)
      .join(' ');
    expect(texto).not.toMatch(/\d+\s?%|Q\s?\d/);
    expect(GLOSARIO['agente-de-retencion'].definicion).toContain('exportar no basta');
    expect(GLOSARIO['agente-de-retencion'].definicion).toContain('No suponga');
  });
});
