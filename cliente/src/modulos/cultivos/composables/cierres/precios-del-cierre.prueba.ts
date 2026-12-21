import { describe, expect, it } from 'vitest';
import type { PropuestaDeCierre } from '../../servicios/cierres.api';
import { preciosDeLaVentana } from './precios-del-cierre';

const propuesta = (preciosDeReferencia: PropuestaDeCierre['preciosDeReferencia']): PropuestaDeCierre => ({
  ...{ fecha: '2026-12-20', fechaSugerida: null, diferencia: null, ajustado: null, deterioro: null },
  ...{ ajustesDeRenta: [], preciosDeReferencia, avisos: [], rechazoDeFecha: null },
});
const nombres = { a1: 'Maíz', a2: 'Papaya', a3: 'Frijol' };

describe('los precios de la ventana de cerrar', () => {
  it('muestra todos los de la propuesta con su origen, también los anotados', () => {
    const lista = preciosDeLaVentana({
      ...{ anotados: {}, nombres, pedido: null },
      propuesta: propuesta([
        { articuloId: 'a1', origen: 'anotado', precio: '1.00' },
        { articuloId: 'a2', origen: 'catalogo', precio: null },
        { articuloId: 'a3', origen: 'cosecha', precio: '9.00' },
      ]),
    });
    expect(lista.map((p) => [p.nombre, p.origen, p.editable])).toEqual([
      ['Frijol', 'cosecha', false],
      ['Maíz', 'anotado', true],
      ['Papaya', 'catalogo', true],
    ]);
  });

  it('un recálculo no quita el campo de lo que ya se escribió, ni sin propuesta', () => {
    const base = { anotados: { a1: '1' }, nombres, pedido: null };
    expect(preciosDeLaVentana({ ...base, propuesta: null }).map((p) => p.articuloId)).toEqual(['a1']);
    const recalculada = propuesta([{ articuloId: 'a1', origen: 'anotado', precio: '1.00' }]);
    expect(preciosDeLaVentana({ ...base, propuesta: recalculada })).toHaveLength(1);
  });

  it('ofrece el campo del producto que el servidor pidió, con el nombre que mandó', () => {
    const pedido = { tipo: 'precio' as const, articuloId: 'a9', producto: 'Chile' };
    const lista = preciosDeLaVentana({ propuesta: null, anotados: {}, nombres, pedido });
    expect(lista).toEqual([{ articuloId: 'a9', nombre: 'Chile', origen: 'catalogo', precio: null, editable: true }]);
  });
});
