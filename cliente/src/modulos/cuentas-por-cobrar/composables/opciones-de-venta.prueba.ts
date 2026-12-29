import { describe, expect, it } from 'vitest';
import type { ProductoDelMostrador } from '../servicios/mostrador.api';
import { agregarAlCarrito, sumarCantidad, type LineaDelCarrito } from './edicion-de-venta';
import { lineasPedidas } from './lineas-pedidas';
import {
  alternarSin,
  faltaEnElRenglon,
  faltaPorElegir,
  opcionesPedidas,
  pasosDe,
  preparadoDe,
  quitarUno,
  respuestaVacia,
  respuestasDe,
  resumenDePreparados,
  tocar,
  type Preparado,
} from './opciones-de-venta';

const producto = (id: string, extra: Partial<ProductoDelMostrador> = {}) =>
  ({ id, nombre: id, tipo: 'platillo', componentes: [], ...extra }) as ProductoDelMostrador;

const catalogo = {
  productos: [
    producto('split'),
    producto('combo', { tipo: 'combo', componentes: [{ productoId: 'split', cantidad: '2' }] }),
    producto('gaseosa'),
  ],
  opciones: [
    {
      productoId: 'split',
      renglones: [
        {
          ...{ renglonId: 'bolas', nombre: 'Bola de helado', veces: 3, seElige: true, sePuedeQuitar: false },
          articulos: [
            { articuloId: 'fresa', nombre: 'Fresa' },
            { articuloId: 'vainilla', nombre: 'Vainilla' },
          ],
        },
        {
          ...{ renglonId: 'cereza', nombre: 'Cereza', veces: 1, seElige: false, sePuedeQuitar: true },
          articulos: [{ articuloId: 'c', nombre: 'Cereza' }],
        },
      ],
    },
  ],
};

const pasos = pasosDe(catalogo, 'split');
const [bolas, cereza] = [pasos[0]!, pasos[1]!];

const tresBolas = (): Preparado => {
  let respuesta = respuestaVacia();
  for (const sabor of ['fresa', 'fresa', 'vainilla']) respuesta = tocar(respuesta, bolas, sabor);
  return preparadoDe(pasos, { [bolas.clave]: respuesta, [cereza.clave]: alternarSin(respuestaVacia()) });
};

describe('lo que se elige al vender', () => {
  it('sin opciones no pregunta; con ellas pregunta 3 bolas y la cereza', () => {
    expect(pasosDe(catalogo, 'gaseosa')).toEqual([]);
    expect(pasos.map((p) => p.requerido)).toEqual([3, 1]);
  });

  it('dice qué falta, no deja pasarse y deja quitar uno', () => {
    let respuesta = tocar(respuestaVacia(), bolas, 'fresa');
    expect(faltaPorElegir(pasos, { [bolas.clave]: respuesta })).toBe('Falta elegir 2 de Bola de helado.');
    for (const sabor of ['fresa', 'vainilla', 'vainilla']) respuesta = tocar(respuesta, bolas, sabor);
    expect(respuesta.veces).toEqual({ fresa: 2, vainilla: 1 });
    expect(faltaPorElegir(pasos, { [bolas.clave]: respuesta })).toBeNull();
    expect(quitarUno(respuesta, 'vainilla').veces).toEqual({ fresa: 2 });
  });

  it('dice lo elegido y suma las unidades al mandarlo', () => {
    const preparado = tresBolas();

    expect(resumenDePreparados([preparado, preparado])).toEqual(['2 × Fresa ×2, Vainilla · sin cereza']);
    expect(opcionesPedidas([preparado, preparado])).toEqual([
      {
        renglonId: 'bolas',
        articulos: [
          { articuloId: 'fresa', veces: '4' },
          { articuloId: 'vainilla', veces: '2' },
        ],
        sin: '0',
      },
      { renglonId: 'cereza', articulos: [], sin: '2' },
    ]);
  });

  it('en un combo pregunta por cada producto, con sus unidades', () => {
    const delCombo = pasosDe(catalogo, 'combo');

    expect(delCombo.map((p) => [p.productoId, p.requerido])).toEqual([
      ['split', 6],
      ['split', 2],
    ]);
  });

  it('la hoja repite lo de la unidad anterior', () => {
    const respuestas = respuestasDe(pasos, tresBolas());

    expect(respuestas[bolas.clave]!.veces).toEqual({ fresa: 2, vainilla: 1 });
    expect(respuestas[cereza.clave]!.sin).toBe(true);
  });

  it('el carrito suma una unidad con lo suyo, quita la última y lo manda', () => {
    const nuevo = { id: 'split', nombre: 'Split', precioEnCentavos: 3500, preparado: tresBolas() };
    let lineas: LineaDelCarrito[] = agregarAlCarrito([], nuevo);
    lineas = agregarAlCarrito(lineas, nuevo);

    expect(lineas[0]).toMatchObject({ cantidad: '2' });
    expect(lineas[0]!.preparados).toHaveLength(2);
    expect(lineasPedidas(lineas)[0]!.opciones![0]!.articulos[0]).toEqual({ articuloId: 'fresa', veces: '4' });
    expect(sumarCantidad(lineas, 'split', -1)[0]!.preparados).toHaveLength(1);
  });

  it('«sin…» elegido para 2 no sirve si la cantidad sube a 3', () => {
    const sinCereza = (unidades: number) =>
      preparadoDe([pasosDe(catalogo, 'split', unidades)[1]!], { [cereza.clave]: alternarSin(respuestaVacia()) });
    const soloCereza = (unidades: number) => [pasosDe(catalogo, 'split', unidades)[1]!];

    expect(faltaEnElRenglon(soloCereza(2), [sinCereza(2)])).toBe(false);
    expect(faltaEnElRenglon(soloCereza(3), [sinCereza(2)])).toBe(true);
  });

  it('en la factura dice si lo elegido no alcanza para la cantidad escrita', () => {
    expect(faltaEnElRenglon(pasos, [tresBolas()])).toBe(false);
    expect(faltaEnElRenglon(pasosDe(catalogo, 'split', 2), [tresBolas()])).toBe(true);
  });
});
