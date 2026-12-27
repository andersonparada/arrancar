import { describe, expect, it } from 'vitest';
import { especieDeLaCria, exigirPadreDeLaMadre, exigirPadresDeLaCria, PadresDeOtraEspecie } from './cruces.js';

describe('los cruces', () => {
  it('yegua con burro y burra con caballo dan mular; lo demás, la especie de la madre', () => {
    expect(especieDeLaCria('equino', 'asnal')).toBe('mular');
    expect(especieDeLaCria('asnal', 'equino')).toBe('mular');
    expect(especieDeLaCria('equino', 'equino')).toBe('equino');
    expect(especieDeLaCria('ovino', null)).toBe('ovino');
  });

  it('un toro no sirve a una oveja ni una mula sirve a nadie', () => {
    expect(() => exigirPadreDeLaMadre('equino', 'asnal')).not.toThrow();
    expect(() => exigirPadreDeLaMadre('ovino', 'bovino')).toThrow(PadresDeOtraEspecie);
    expect(() => exigirPadreDeLaMadre('equino', 'mular')).toThrow(PadresDeOtraEspecie);
  });

  it('revisa a los padres anotados en un animal', () => {
    expect(() => exigirPadresDeLaCria('mular', { madre: 'equino', padre: 'asnal' })).not.toThrow();
    expect(() => exigirPadresDeLaCria('mular', { madre: 'asnal', padre: null })).not.toThrow();
    expect(() => exigirPadresDeLaCria('mular', { madre: 'equino', padre: 'equino' })).toThrow(PadresDeOtraEspecie);
    expect(() => exigirPadresDeLaCria('equino', { madre: 'equino', padre: 'asnal' })).toThrow(PadresDeOtraEspecie);
    expect(() => exigirPadresDeLaCria('mular', { madre: 'mular', padre: null })).toThrow(PadresDeOtraEspecie);
  });
});
