import { describe, expect, it } from 'vitest';
import type { ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import {
  mermaPropuesta,
  opcionesDeCiclosParaCosecha,
  opcionesDeProductos,
  principalUnico,
  productosDelDestino,
} from './opciones-de-cosecha';

const producto = (cambios: Partial<ProductoDeCultivo>): ProductoDeCultivo => ({
  id: 'p',
  articuloId: 'a',
  articuloNombre: 'Maíz',
  destinoId: null,
  destinoNombre: null,
  papel: 'principal',
  precioDeReferencia: null,
  costosDeVentaEstimados: null,
  cuentaEnProduccion: true,
  mermaNormalPct: null,
  ...cambios,
});

describe('opciones de la cosecha', () => {
  it('solo ofrece los productos del destino del ciclo y los que no tienen destino', () => {
    const lista = [
      producto({ articuloId: 'a1' }),
      producto({ articuloId: 'a2', destinoId: 'semilla' }),
      producto({ articuloId: 'a3', destinoId: 'venta' }),
    ];
    expect(productosDelDestino(lista, 'venta').map(({ articuloId }) => articuloId)).toEqual(['a1', 'a3']);
  });

  it('no repite un artículo', () => {
    const lista = [producto({ articuloId: 'a1' }), producto({ articuloId: 'a1', destinoId: 'venta' })];
    expect(productosDelDestino(lista, 'venta')).toHaveLength(1);
  });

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
