import { describe, expect, it } from 'vitest';
import type { ExistenciasDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import {
  agregarAlCarrito,
  ponerCantidad,
  ponerDescuento,
  ponerPrecio,
  sumarCantidad,
  totalesDelCarrito,
  type LineaDelCarrito,
} from './edicion-de-venta';
import type { EstadoDeProducto } from './existencias-del-mostrador';
import { lineasPedidas } from './lineas-pedidas';
import { ofertasPorMonto, ponerMonto, previsionDelMonto, type OfertaPorMonto } from './venta-por-monto';

const oferta = (cambios: Partial<OfertaPorMonto> = {}): OfertaPorMonto => ({
  productoId: 'queso',
  nombre: 'Queso',
  precioEnCentavos: 2700,
  unidad: 'lb',
  disponible: 100_000,
  bloquea: true,
  ...cambios,
});

const pedir = (lineas: LineaDelCarrito[], monto: number, producto = oferta()) =>
  ponerMonto(lineas, producto, { monto, modo: 'sumar' });

describe('ponerMonto', () => {
  it('Q25 a Q27.00 saca la cantidad y cobra Q25.00', () => {
    const lineas = pedir([], 2500);

    expect(lineas[0]).toMatchObject({ cantidad: '0.9259', montoEnCentavos: 2500 });
    expect(totalesDelCarrito(lineas).total).toBe(2500);
  });

  it.each([15_000, 93_500, 123_457])('con precio de %i centavos cobra justo lo pedido', (precioEnCentavos) => {
    expect(totalesDelCarrito(pedir([], 2500, oferta({ precioEnCentavos }))).total).toBe(2500);
  });

  it('otro monto del mismo producto se recalcula sobre la suma en quetzales', () => {
    const caro = oferta({ precioEnCentavos: 8500 });

    const lineas = pedir(pedir([], 500, caro), 1000, caro);

    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatchObject({ cantidad: '0.1765', montoEnCentavos: 1500 });
    expect(totalesDelCarrito(lineas).total).toBe(1500);
  });

  it('dos productos por monto suman exacto', () => {
    const crema = oferta({ productoId: 'crema', precioEnCentavos: 15_000 });

    expect(totalesDelCarrito(pedir(pedir([], 2500), 1000, crema)).total).toBe(3500);
  });

  it('«cambiar» reemplaza el monto en vez de sumarlo', () => {
    const lineas = ponerMonto(pedir([], 2500), oferta(), { monto: 1000, modo: 'poner' });

    expect(totalesDelCarrito(lineas).total).toBe(1000);
  });

  it.each([
    { tipo: 'porcentaje', valor: '10' } as const,
    { tipo: 'porcentaje', valor: '33.33' } as const,
    { tipo: 'monto', valor: '5.00' } as const,
  ])('con descuento %o se cobra lo pedido', (descuento) => {
    const lineas = ponerDescuento(pedir([], 2500), 'queso', descuento);

    expect(totalesDelCarrito(lineas).total).toBe(2500);
  });

  it.each(['99.99', '99.90', '99.50', '99'])('el monto más grande con %s % de descuento no congela', (valor) => {
    const lineas = ponerDescuento(pedir([], 99_999_999_999_999), 'queso', { tipo: 'porcentaje', valor });

    expect(totalesDelCarrito(lineas).total).toBeGreaterThan(0);
  });

  it('al escribir otro precio la cantidad se vuelve a sacar del dinero', () => {
    const lineas = ponerPrecio(pedir([], 2500), 'queso', '25.00');

    expect(lineas[0]?.cantidad).toBe('1');
    expect(totalesDelCarrito(lineas).total).toBe(2500);
  });

  it.each([
    ['escribir la cantidad', (l: LineaDelCarrito[]) => ponerCantidad(l, 'queso', '2')],
    ['tocar +', (l: LineaDelCarrito[]) => sumarCantidad(l, 'queso', 1)],
    [
      'tocar otra vez el producto',
      (l: LineaDelCarrito[]) => agregarAlCarrito(l, { id: 'queso', nombre: 'Queso', precioEnCentavos: 2700 }),
    ],
  ])('%s deja de vender por monto', (_caso, cambiar) => {
    expect(cambiar(pedir([], 2500))[0]?.montoEnCentavos).toBeUndefined();
  });

  it('al servidor va el monto junto con la cantidad', () => {
    expect(lineasPedidas(pedir([], 2500))[0]).toMatchObject({ cantidad: '0.9259', monto: '25.00' });
  });
});

describe('previsionDelMonto', () => {
  const prever = (texto: string, producto = oferta(), lineas: LineaDelCarrito[] = []) =>
    previsionDelMonto(texto, producto, { anterior: lineas[0], modo: 'sumar' });

  it('dice cuánto despachar y lo que se cobrará', () => {
    expect(prever('25')).toMatchObject({ cantidad: 9259, total: 2500, antes: 0, falta: false });
  });

  it.each(['', '0', 'abc'])('sin un monto que se entienda («%s») no hay previsión', (texto) => {
    expect(prever(texto)).toBeNull();
  });

  it.each([
    [2700, 9999, null],
    [2700, 15_003, null],
    [15_000, 1667, null],
    [2700, 9999, { tipo: 'porcentaje', valor: '33.33' } as const],
  ])('precio %i con %i en bodega: lo que propone sí cabe (%o)', (precioEnCentavos, disponible, descuento) => {
    const producto = oferta({ precioEnCentavos, disponible });
    const lineas = descuento ? ponerDescuento(pedir([], 1, producto), 'queso', descuento) : [];
    const cambiar = (texto: string) => previsionDelMonto(texto, producto, { anterior: lineas[0], modo: 'poner' });
    const maximo = cambiar('10000')!.maximoPorPedir;

    expect(cambiar((maximo / 100).toFixed(2))!.falta).toBe(false);
  });

  it('si la venta ya lleva algo, propone solo lo que falta por agregar', () => {
    const producto = oferta({ disponible: 20_000 });

    expect(prever('100', producto, pedir([], 2500, producto))).toMatchObject({ falta: true, maximoPorPedir: 2900 });
  });
});

describe('ofertasPorMonto', () => {
  const producto = (cambios: Partial<ProductoDelMostrador> = {}) =>
    ({
      id: 'queso',
      nombre: 'Queso',
      precio: '27.00',
      articuloId: 'art',
      descarga: 'existencia',
      componentes: [],
      ...cambios,
    }) as ProductoDelMostrador;
  const existencias = (porPesoOVolumen: boolean) =>
    ({
      sinExistencia: 'bloquear',
      hoy: '2026-12-31',
      articulos: [{ articuloId: 'art', unidad: 'lb', disponible: '10', porPesoOVolumen, lotes: [] }],
    }) as unknown as ExistenciasDelMostrador;
  const ofertas = (cambios: Partial<ProductoDelMostrador> = {}, porPeso = true, bloqueo: string | null = null) =>
    ofertasPorMonto([producto(cambios)], {
      existencias: existencias(porPeso),
      estados: new Map([['queso', { bloqueo } as EstadoDeProducto]]),
      esPedido: false,
    });

  it('se ofrece en lo que se vende por peso o volumen', () => {
    expect(ofertas().get('queso')).toMatchObject({ precioEnCentavos: 2700, disponible: 100_000, bloquea: true });
  });

  it.each([
    ['lo que se vende por unidad', () => ofertas({}, false)],
    ['un producto sin artículo', () => ofertas({ articuloId: null })],
    ['un combo', () => ofertas({ descarga: 'componentes' as ProductoDelMostrador['descarga'] })],
    ['un precio que se pacta', () => ofertas({ precioAlVender: true } as Partial<ProductoDelMostrador>)],
    ['un producto sin precio', () => ofertas({ precio: '0.00' })],
    ['lo que no se puede sumar', () => ofertas({}, true, 'Sin existencia.')],
  ])('no se ofrece en %s', (_caso, armar) => {
    expect(armar().size).toBe(0);
  });
});
