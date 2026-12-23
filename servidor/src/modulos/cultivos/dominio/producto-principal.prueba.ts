import { describe, expect, it } from 'vitest';
import { productoDeLaRenta } from './producto-principal.js';

const producto = (articuloId: string, papel: string, destinoId: string | null = null) => ({
  articuloId,
  papel,
  destinoId,
});

const con = (destinoId: string | null, articuloId: string | null = null) => ({ destinoId, articuloId });

describe('el producto de la renta al cerrar sin devengos', () => {
  it('con un principal por destino sale el del destino del ciclo, no el primero', () => {
    const productos = [producto('grano', 'principal', 'grano'), producto('silo', 'principal', 'silo')];

    expect(productoDeLaRenta(productos, con('silo'))?.articuloId).toBe('silo');
    expect(productoDeLaRenta(productos, con(null))).toBeNull();
  });

  it('el artículo del contrato gana si es del cultivo y sale en ese destino', () => {
    const milpa = [producto('silo', 'principal'), producto('maiz', 'coproducto')];

    expect(productoDeLaRenta(milpa, con(null, 'maiz'))?.articuloId).toBe('maiz');
    expect(productoDeLaRenta(milpa, con(null, 'frijol'))?.articuloId).toBe('silo');
    expect(productoDeLaRenta([...milpa, producto('leche', 'coproducto', 'otro')], con(null, 'leche'))?.articuloId).toBe(
      'silo',
    );
  });
});
