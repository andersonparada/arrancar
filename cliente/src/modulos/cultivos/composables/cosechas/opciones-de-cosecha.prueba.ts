import { describe, expect, it } from 'vitest';
import type { ProductoParaCosechar } from '../../servicios/catalogos-de-cultivos.api';
import {
  mermaPropuesta,
  opcionesDeCiclosParaCosecha,
  opcionesDeProductos,
  principalUnico,
} from './opciones-de-cosecha';

const producto = (cambios: Partial<ProductoParaCosechar>): ProductoParaCosechar => ({
  articuloId: 'a',
  articuloNombre: 'Maíz',
  papel: 'principal',
  mermaNormalPct: null,
  ...cambios,
});

describe('opciones de la cosecha', () => {
  it('ordena los productos por nombre y dice su papel', () => {
    const opciones = opcionesDeProductos([
      producto({ articuloId: 'b', articuloNombre: 'Rastrojo', papel: 'subproducto' }),
      producto({ articuloId: 'a', articuloNombre: 'Frijol', papel: 'coproducto' }),
    ]);
    expect(opciones.map(({ texto }) => texto)).toEqual([
      'Elija el producto',
      'Frijol (coproducto)',
      'Rastrojo (subproducto)',
    ]);
  });

  it('propone el principal solo si hay uno', () => {
    expect(principalUnico([producto({ articuloId: 'a1' })])?.articuloId).toBe('a1');
    expect(principalUnico([producto({ articuloId: 'a1' }), producto({ articuloId: 'a2' })])).toBeNull();
  });

  it('propone la merma del producto elegido', () => {
    expect(mermaPropuesta([producto({ articuloId: 'a1', mermaNormalPct: '2.00' })], 'a1')).toBe('2.00');
    expect(mermaPropuesta([], 'a1')).toBe('');
  });

  it('al cambiar de producto propone la merma del nuevo, aunque el anterior tuviera una', () => {
    const productos = [
      producto({ articuloId: 'a1', mermaNormalPct: '2.00' }),
      producto({ articuloId: 'a2', mermaNormalPct: null }),
      producto({ articuloId: 'a3', mermaNormalPct: '4.50' }),
    ];

    expect(mermaPropuesta(productos, 'a3')).toBe('4.50');
    expect(mermaPropuesta(productos, 'a2')).toBe('');
  });

  it('solo ofrece los ciclos en curso, por nombre', () => {
    const base = { localidadId: 'l', parcelas: [] };
    const opciones = opcionesDeCiclosParaCosecha([
      { ...base, id: '1', codigo: 'B', nombre: 'Frijol', estado: 'en_curso' },
      { ...base, id: '2', codigo: 'A', nombre: 'Maíz', estado: 'planificado' },
      { ...base, id: '3', codigo: 'A', nombre: 'Maíz', estado: 'en_curso' },
    ]);
    expect(opciones.map(({ valor }) => valor)).toEqual([null, '3', '1']);
  });
});
