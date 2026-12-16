import { describe, expect, it } from 'vitest';
import type { ProductoDeCultivoDto } from '../../dto/producto-de-cultivo.dto.js';
import { productosParaCosechar } from './obtener-catalogos-de-cultivos.js';

const producto = (articuloId: string, destinoId: string | null, mermaNormalPct: string | null): ProductoDeCultivoDto =>
  ({
    id: `${articuloId}-${destinoId}`,
    articuloId,
    articuloNombre: `Artículo ${articuloId}`,
    destinoId,
    destinoNombre: null,
    papel: 'principal',
    mermaNormalPct,
  }) as unknown as ProductoDeCultivoDto;

describe('productosParaCosechar', () => {
  it('con el artículo repetido toma la fila del destino del ciclo, sin importar el orden', () => {
    const sinDestinoPrimero = [producto('a', null, '5'), producto('a', 'd1', '8')];
    const conDestinoPrimero = [producto('a', 'd1', '8'), producto('a', null, '5')];

    expect(productosParaCosechar(sinDestinoPrimero, 'd1')).toEqual([
      { articuloId: 'a', articuloNombre: 'Artículo a', papel: 'principal', mermaNormalPct: '8' },
    ]);
    expect(productosParaCosechar(conDestinoPrimero, 'd1')[0]?.mermaNormalPct).toBe('8');
  });

  it('sin fila del destino del ciclo usa la que no tiene destino y descarta la de otro destino', () => {
    const filas = [producto('a', 'otro', '9'), producto('a', null, '5'), producto('b', 'otro', '1')];

    const resultado = productosParaCosechar(filas, 'd1');

    expect(resultado.map(({ articuloId, mermaNormalPct }) => [articuloId, mermaNormalPct])).toEqual([['a', '5']]);
  });
});
