import { describe, expect, it } from 'vitest';
import { motivoParaNoEliminarRol } from './motivo-para-no-eliminar';

describe('motivoParaNoEliminarRol', () => {
  it('sin usuarios no hay motivo', () => {
    expect(motivoParaNoEliminarRol(0)).toBe('');
  });

  it('con usuarios dice cuántos y cómo corregirlo', () => {
    expect(motivoParaNoEliminarRol(1)).toContain('Lo tiene 1 usuario.');
    expect(motivoParaNoEliminarRol(3)).toContain('Lo tienen 3 usuarios.');
    expect(motivoParaNoEliminarRol(3)).toContain('Quíteselo');
  });
});
