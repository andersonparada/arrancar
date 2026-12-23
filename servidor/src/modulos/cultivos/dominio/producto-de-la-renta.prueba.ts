import { describe, expect, it } from 'vitest';
import { elegirProductoDeLaRenta } from './producto-de-la-renta.js';
import { principalDelDestino } from './producto-principal.js';

const producto = (articuloId: string, papel = 'principal', destinoId: string | null = null) => ({
  articuloId,
  papel,
  destinoId,
});

const milpa = [
  producto('maiz', 'principal', 'grano'),
  producto('silo', 'principal', 'silo'),
  producto('frijol', 'coproducto'),
  producto('rastrojo', 'subproducto'),
];

const elegir = (cosechados: string[], cambios: { destinoId?: string | null; delContrato?: string | null } = {}) =>
  elegirProductoDeLaRenta({
    delCultivo: milpa,
    cosechados: new Set(cosechados),
    destinoId: 'grano',
    delContrato: 'maiz',
    ...cambios,
  });

describe('el producto de la renta al cerrar sin devengos', () => {
  it('con un principal por destino sale el del destino', () => {
    expect(principalDelDestino(milpa, 'silo')?.articuloId).toBe('silo');
    expect(principalDelDestino(milpa, null)).toBeNull();
  });

  it('manda el artículo del contrato si se cosechó, aunque sea subproducto', () => {
    expect(elegir(['maiz', 'frijol'])).toEqual({ articuloId: 'maiz', situacion: 'pactado', otros: ['frijol'] });
    expect(elegir(['rastrojo'], { delContrato: 'rastrojo' })).toMatchObject({ situacion: 'pactado' });
  });

  it('si se cosechó otro, sale el principal del destino y los demás se nombran', () => {
    expect(elegir(['silo', 'frijol'], { destinoId: 'silo' })).toEqual({
      articuloId: 'silo',
      situacion: 'otro_del_pactado',
      otros: ['frijol'],
    });
    expect(elegir(['silo'], { delContrato: null, destinoId: 'silo' })).toMatchObject({ situacion: 'sin_articulo' });
  });

  it('sin el principal sale el único otro; con varios no se escoge', () => {
    expect(elegir(['frijol'], { destinoId: 'silo' })).toMatchObject({
      articuloId: 'frijol',
      situacion: 'otro_del_pactado',
    });
    expect(elegir(['frijol', 'silo'])).toEqual({ articuloId: 'maiz', situacion: 'varios', otros: ['silo', 'frijol'] });
  });

  it('sin cosecha, o solo con un subproducto ajeno al contrato, no hay de qué', () => {
    expect(elegir([])).toEqual({ articuloId: 'maiz', situacion: 'sin_cosecha', otros: [] });
    expect(elegir(['rastrojo'], { delContrato: null })).toMatchObject({ situacion: 'sin_cosecha' });
  });
});
