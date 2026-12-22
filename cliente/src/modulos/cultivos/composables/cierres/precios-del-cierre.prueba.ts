import { describe, expect, it } from 'vitest';
import type { PrecioDeReferenciaPropuesto, PropuestaDeCierre } from '../../servicios/cierres.api';
import {
  nombreDeRespaldo,
  preciosDeLaVentana,
  textoDelPrecioDeCosecha,
  type PrecioDeLaVentana,
} from './precios-del-cierre';

const propuesta = (preciosDeReferencia: PrecioDeReferenciaPropuesto[]): PropuestaDeCierre => ({
  ...{ fecha: '2026-12-20', fechaSugerida: null, diferencia: null, ajustado: null, deterioro: null },
  ...{ ajustesDeRenta: [], preciosDeReferencia, avisos: [], rechazoDeFecha: null, diasParaDevengoAntiguo: 90 },
});
const nombres = { a1: 'Maíz', a2: 'Papaya', a3: 'Frijol' };
const precio = (cambios: Partial<PrecioDeReferenciaPropuesto>): PrecioDeReferenciaPropuesto => ({
  ...{ articuloId: 'a1', articuloNombre: 'Maíz', unidad: 'Quintal', origen: 'anotado', precio: '1.000000' },
  cosecha: null,
  ...cambios,
});
const detalle = (cambios = {}) => ({
  ...{ cantidad: '10.0000', valor: '25.00', cosechas: 2, ultimaFecha: '2026-09-14' },
  rango: { minimo: '2.000000', maximo: '3.000000', ultimoPrecio: '3.000000' },
  ...cambios,
});

describe('los precios de la ventana de cerrar', () => {
  it('muestra todos los de la propuesta con su origen y su unidad, también los de la cosecha', () => {
    const lista = preciosDeLaVentana({
      ...{ anotados: {}, nombres, cultivo: 'Frijol', pedido: null },
      propuesta: propuesta([
        precio({ articuloId: 'a1', articuloNombre: 'Maíz' }),
        precio({ articuloId: 'a2', articuloNombre: 'Papaya', unidad: 'Ciento', origen: 'catalogo', precio: null }),
        precio({ articuloId: 'a3', articuloNombre: 'Frijol', unidad: 'Libra', origen: 'cosecha', cosecha: detalle() }),
      ]),
    });
    expect(lista.map((p) => [p.nombre, p.origen, p.unidad, p.editable])).toEqual([
      ['Frijol', 'cosecha', 'Libra', false],
      ['Maíz', 'anotado', 'Quintal', true],
      ['Papaya', 'catalogo', 'Ciento', true],
    ]);
  });

  it('un artículo con renglones de las dos clases sale en dos filas: la de la cosecha, de solo lectura, y la editable', () => {
    const lista = preciosDeLaVentana({
      ...{ anotados: { a3: '4' }, nombres, cultivo: 'Frijol', pedido: null },
      propuesta: propuesta([
        precio({ articuloId: 'a3', articuloNombre: 'Frijol', origen: 'cosecha', cosecha: detalle() }),
        precio({ articuloId: 'a3', articuloNombre: 'Frijol', origen: 'anotado', precio: '4.000000' }),
      ]),
    });
    expect(lista.map((p) => [p.origen, p.editable])).toEqual([
      ['anotado', true],
      ['cosecha', false],
    ]);
  });

  it('un recálculo no quita el campo de lo que ya se escribió, ni sin propuesta', () => {
    const base = { anotados: { a1: '1' }, nombres, cultivo: 'Frijol', pedido: null };
    expect(preciosDeLaVentana({ ...base, propuesta: null }).map((p) => p.articuloId)).toEqual(['a1']);
    expect(preciosDeLaVentana({ ...base, propuesta: propuesta([precio({})]) })).toHaveLength(1);
  });

  it('sin el nombre del producto usa el del cultivo del ciclo con su papel, nunca «Producto»', () => {
    const base = { propuesta: null, nombres: {}, cultivo: 'Tabaco', pedido: null };
    const [fila] = preciosDeLaVentana({ ...base, anotados: { a7: '2' } });
    expect(fila?.nombre).toBe('Tabaco (principal)');
    expect(nombreDeRespaldo('Papaya', 'coproducto')).toBe('Papaya (coproducto)');
  });

  it('ofrece el campo del producto que el servidor pidió, con el nombre y la unidad que mandó', () => {
    const pedido = { tipo: 'precio' as const, articuloId: 'a9', producto: 'Chile', unidad: 'Caja' };
    const lista = preciosDeLaVentana({ propuesta: null, anotados: {}, nombres, cultivo: 'Frijol', pedido });
    expect(lista).toEqual([
      {
        ...{ articuloId: 'a9', nombre: 'Chile', origen: 'catalogo', precio: null },
        ...{ unidad: 'Caja', cosecha: null, editable: true },
      },
    ]);
  });
});

describe('el texto del precio de la cosecha', () => {
  const formato = { monto: (v: string) => `Q ${Number(v)}`, fecha: (v: string) => v.split('-').reverse().join('/') };
  const fila = (cambios: Partial<PrecioDeLaVentana>): PrecioDeLaVentana => ({
    ...{ articuloId: 'a3', nombre: 'Frijol', origen: 'cosecha', precio: '2.500000', unidad: 'Libra' },
    ...{ cosecha: detalle(), editable: false },
    ...cambios,
  });

  it('con varias cosechas y precios distintos dice el promedio, el rango y la última', () => {
    expect(textoDelPrecioDeCosecha(fila({}), formato)).toBe(
      'De la cosecha: Q 2.5 por Libra, promedio de 2 cosechas (de Q 2 a Q 3; la última, Q 3 el 14/09/2026)',
    );
  });

  it('con una sola cosecha o con el mismo precio no cuenta rango', () => {
    expect(textoDelPrecioDeCosecha(fila({ cosecha: detalle({ cosechas: 1, rango: null }) }), formato)).toBe(
      'De la cosecha: Q 2.5 por Libra',
    );
    expect(textoDelPrecioDeCosecha(fila({ cosecha: detalle({ rango: null }) }), formato)).toBe(
      'De la cosecha: Q 2.5 por Libra, en 2 cosechas',
    );
  });

  it('sin costos.ver no hay rango pero la última cosecha sí se sabe: solo cuenta las cosechas', () => {
    const sinPrecios = fila({ precio: null, cosecha: detalle({ valor: null, rango: null }) });
    expect(textoDelPrecioDeCosecha(sinPrecios, formato)).toBe('De la cosecha: sin precio, en 2 cosechas');
  });

  it('sin la unidad dice «unidad»', () => {
    expect(textoDelPrecioDeCosecha(fila({ unidad: null, cosecha: detalle({ rango: null }) }), formato)).toContain(
      'por unidad',
    );
  });
});
