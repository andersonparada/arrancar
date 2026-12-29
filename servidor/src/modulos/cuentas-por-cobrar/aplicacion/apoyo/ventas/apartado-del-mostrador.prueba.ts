import { describe, expect, it } from 'vitest';
import { sinLoApartado } from './apartado-del-mostrador.js';

const articulo = {
  ...{ articuloId: 'a', unidad: 'u', disponible: '100.0000', manejaLotes: true },
  lotes: [
    { id: 'l1', codigo: 'L-1', fechaDeVencimiento: null, disponible: '98.0000' },
    { id: 'l2', codigo: 'L-2', fechaDeVencimiento: null, disponible: '2.0000' },
  ],
};

describe('lo apartado como pérdida en el mostrador', () => {
  it('sin nada apartado queda igual', () => {
    expect(sinLoApartado(articulo, [])).toEqual(articulo);
  });

  it('se resta del total y de su lote, y el lote que queda en cero no se ofrece', () => {
    const quedo = sinLoApartado(articulo, [{ articuloId: 'a', loteId: 'l2', cantidad: '2.0000' }]);

    expect(quedo).toMatchObject({ disponible: '98.0000', apartado: '2.0000' });
    expect(quedo.lotes.map(({ id }) => id)).toEqual(['l1']);
  });
});
