import { describe, expect, it } from 'vitest';
import { manejoValido, POR_ANIMAL } from './manejo-de-lote.js';

const porCabezas = { ...POR_ANIMAL, manejo: 'por_cabezas' as const };

describe('cómo se lleva un lote', () => {
  it('ovejas, cabras y cerdos a elegir; aves por cabezas; bovinos por animal', () => {
    expect(manejoValido('ovino', porCabezas)).toMatchObject({ manejo: 'por_cabezas', propiedad: 'propio' });
    expect(manejoValido('ovino', POR_ANIMAL)).toMatchObject({ manejo: 'por_animal', propiedad: null });
    expect(() => manejoValido('ave', POR_ANIMAL)).toThrow('por cabezas');
    expect(() => manejoValido('bovino', porCabezas)).toThrow('por animal');
  });

  it('las cabezas de un tercero dicen de quién son, y en sociedad el porcentaje', () => {
    expect(() => manejoValido('caprino', { ...porCabezas, propiedad: 'de_tercero' })).toThrow('de quién');
    const enSociedad = { ...porCabezas, propiedad: 'en_sociedad' as const, propietario: 'Chepe' };

    expect(() => manejoValido('caprino', enSociedad)).toThrow('porcentaje');
    expect(manejoValido('caprino', { ...enSociedad, porcentajePropio: '50' })).toMatchObject({
      porcentajePropio: '50',
    });
  });
});
