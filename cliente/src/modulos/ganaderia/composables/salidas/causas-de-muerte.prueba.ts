import { describe, expect, it } from 'vitest';
import { opcionesDeCausa } from './causas-de-muerte';

const ofrece = (categorias: string[]) => opcionesDeCausa(categorias).some(({ valor }) => valor === 'parto');

describe('causas de muerte', () => {
  it('la complicación del parto solo se ofrece donde alguna puede parir', () => {
    expect(ofrece(['vaca'])).toBe(true);
    expect(ofrece(['cerdo_de_engorde', 'cerda'])).toBe(true);
    expect(ofrece(['verraco'])).toBe(false);
    expect(ofrece(['cerdo_de_engorde', 'lechon'])).toBe(false);
    expect(ofrece(['pollo_de_engorde', 'gallina'])).toBe(false);
    expect(ofrece(['mula'])).toBe(false);
  });

  it('sin saber todavía cuáles son, no se descarta', () => {
    expect(ofrece([])).toBe(true);
  });
});
