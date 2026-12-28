import { describe, expect, it } from 'vitest';
import {
  agregarAlCarrito,
  cantidadComoTexto,
  cantidadEnDiezmilesimas,
  descuentoDeLinea,
  importeBruto,
  ponerCantidad,
  ponerDescuento,
  problemaDelCarrito,
  sumarCantidad,
  totalesDelCarrito,
  type LineaDelCarrito,
  ponerLotes,
} from './edicion-de-venta';
import { lineasPedidas } from './lineas-pedidas';

const gaseosa = { id: 'g', nombre: 'Gaseosa', precioEnCentavos: 750 };
const corte = { id: 'c', nombre: 'Corte de cabello', precioEnCentavos: 3500 };

describe('cantidades', () => {
  it('lee hasta cuatro decimales y rechaza lo demás', () => {
    expect(cantidadEnDiezmilesimas('1')).toBe(10_000);
    expect(cantidadEnDiezmilesimas('2.5')).toBe(25_000);
    expect(cantidadEnDiezmilesimas('0.0001')).toBe(1);
    expect(cantidadEnDiezmilesimas('0')).toBeNull();
    expect(cantidadEnDiezmilesimas('1.00001')).toBeNull();
    expect(cantidadEnDiezmilesimas('-1')).toBeNull();
    expect(cantidadEnDiezmilesimas('')).toBeNull();
  });

  it('las escribe sin ceros de más', () => {
    expect(cantidadComoTexto(15_000)).toBe('1.5');
    expect(cantidadComoTexto(30_000)).toBe('3');
    expect(cantidadComoTexto(1)).toBe('0.0001');
  });

  it('el importe redondea el medio centavo hacia arriba', () => {
    expect(importeBruto(750, 20_000)).toBe(1500);
    expect(importeBruto(333, 5_000)).toBe(167);
  });
});

describe('el carrito', () => {
  it('agregar el mismo producto suma uno y quitar el último lo saca', () => {
    let carrito = agregarAlCarrito([], gaseosa);
    carrito = agregarAlCarrito(carrito, gaseosa);
    expect(carrito).toHaveLength(1);
    expect(carrito[0]?.cantidad).toBe('2');
    carrito = sumarCantidad(carrito, 'g', -1);
    expect(carrito[0]?.cantidad).toBe('1');
    expect(sumarCantidad(carrito, 'g', -1)).toEqual([]);
  });

  it('suma subtotal, descuentos y total de varias líneas', () => {
    let carrito = agregarAlCarrito(agregarAlCarrito([], gaseosa), corte);
    carrito = ponerCantidad(carrito, 'g', '3');
    carrito = ponerDescuento(carrito, 'c', { tipo: 'monto', valor: '5' });
    expect(totalesDelCarrito(carrito)).toEqual({ subtotal: 2250 + 3500, descuento: 500, total: 5250 });
  });

  it('el descuento en porcentaje se calcula sobre la línea', () => {
    const linea: LineaDelCarrito = {
      productoId: 'c',
      nombre: 'Corte',
      precioEnCentavos: 3500,
      cantidad: '1',
      descuento: { tipo: 'porcentaje', valor: '10' },
    };
    expect(descuentoDeLinea(linea)).toBe(350);
    expect(descuentoDeLinea({ ...linea, descuento: { tipo: 'porcentaje', valor: '12.5' } })).toBe(438);
    expect(descuentoDeLinea({ ...linea, descuento: { tipo: 'porcentaje', valor: 'abc' } })).toBe(0);
  });
});

describe('qué corregir antes de cobrar', () => {
  it('un carrito vacío invita a empezar', () => {
    expect(problemaDelCarrito([])).toMatch(/Toque un producto/);
  });

  it('señala la cantidad inválida con el nombre del producto', () => {
    const carrito = ponerCantidad(agregarAlCarrito([], gaseosa), 'g', '0');
    expect(problemaDelCarrito(carrito)).toMatch(/«Gaseosa»/);
  });

  it('no deja un descuento que vacía la línea', () => {
    const carrito = ponerDescuento(agregarAlCarrito([], gaseosa), 'g', { tipo: 'monto', valor: '7.50' });
    expect(problemaDelCarrito(carrito)).toMatch(/sin total/);
    const bien = ponerDescuento(carrito, 'g', { tipo: 'monto', valor: '1' });
    expect(problemaDelCarrito(bien)).toBeNull();
  });
});

describe('lo que se manda', () => {
  it('lleva producto, cantidad y descuento, nunca el precio', () => {
    const carrito = ponerDescuento(agregarAlCarrito([], gaseosa), 'g', { tipo: 'monto', valor: ' 1 ' });
    expect(lineasPedidas(carrito)).toEqual([
      { productoId: 'g', cantidad: '1', descuento: { tipo: 'monto', valor: '1' } },
    ]);
  });
});

describe('lotes de la línea', () => {
  const lineas = agregarAlCarrito([], { id: 'p', nombre: 'Queso', precioEnCentavos: 100 });
  const eleccion = { productoId: 'p', modo: 'repartido' as const, reparto: { a: '5', b: '3', c: '' } };

  it('se mandan solo cuando la línea los tiene, sin los que quedaron en blanco', () => {
    expect(lineasPedidas(lineas)[0]).not.toHaveProperty('lotes');
    const conLotes = lineas.map((linea) => ({ ...linea, lotes: [{ ...eleccion, fueraDeLista: false }] }));
    expect(lineasPedidas(conLotes)[0]!.lotes).toEqual([
      { productoId: 'p', loteId: 'a', cantidad: '5' },
      { productoId: 'p', loteId: 'b', cantidad: '3' },
    ]);
  });

  it('con el lote fuera de la lista no se manda ninguno', () => {
    const conLotes = lineas.map((linea) => ({ ...linea, lotes: [{ ...eleccion, fueraDeLista: true }] }));
    expect(lineasPedidas(conLotes)[0]).toMatchObject({ lotesPorRegistrar: ['p'] });
    expect(lineasPedidas(conLotes)[0]).not.toHaveProperty('lotes');
  });

  it('lo que se escribe en un lote pasa a ser el reparto de la persona', () => {
    const conLotes = lineas.map((linea) => ({ ...linea, lotes: [{ ...eleccion, fueraDeLista: false }] }));
    const cambiadas = ponerLotes(conLotes, 'p', { parte: 'p', cambio: { tipo: 'escribir', loteId: 'c', texto: '1' } });
    expect(cambiadas[0]!.lotes![0]!.reparto).toEqual({ a: '5', b: '3', c: '1' });
  });
});

describe('más y menos sobre una cantidad mal escrita (NUM-2)', () => {
  it.each(['1,5', '1.00001'])('«%s» no se reemplaza ni quita el renglón', (cantidad) => {
    const lineas = ponerCantidad(agregarAlCarrito([], gaseosa), 'g', cantidad);
    expect(sumarCantidad(lineas, 'g', 1)[0]?.cantidad).toBe(cantidad);
    expect(sumarCantidad(lineas, 'g', -1)[0]?.cantidad).toBe(cantidad);
  });
});
