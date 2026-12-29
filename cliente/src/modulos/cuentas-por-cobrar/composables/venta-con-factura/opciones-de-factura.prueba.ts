import { describe, expect, it } from 'vitest';
import type { ProductoDelMostrador } from '../../servicios/mostrador.api';
import { preparadoDe, pasosDe, type CatalogoConOpciones } from '../opciones-de-venta';
import { comoCarrito, lineaVacia } from './edicion-de-factura';
import { opcionesDelRenglon, problemaDeOpciones } from './opciones-de-factura';

const catalogo: CatalogoConOpciones = {
  productos: [{ id: 'split', nombre: 'Split', tipo: 'platillo', componentes: [] } as unknown as ProductoDelMostrador],
  opciones: [
    {
      productoId: 'split',
      renglones: [
        {
          ...{ renglonId: 'bolas', nombre: 'Bola', veces: 3, seElige: true, sePuedeQuitar: false },
          articulos: [{ articuloId: 'fresa', nombre: 'Fresa' }],
        },
      ],
    },
  ],
};
const renglon = (cantidad: string) => ({ ...lineaVacia(1), productoId: 'split', cantidad, precio: '35' });
const tresDeFresa = preparadoDe(pasosDe(catalogo, 'split'), { 'split:bolas': { veces: { fresa: 3 }, sin: false } });

describe('las opciones de un renglón de la factura', () => {
  it('un producto sin opciones no pregunta nada', () => {
    expect(opcionesDelRenglon(catalogo, { ...renglon('1'), productoId: 'otro' })).toBeNull();
  });

  it('pide elegir, y vuelve a pedirlo si la cantidad cambia', () => {
    const elegido = { ...renglon('1'), preparados: [tresDeFresa] };

    expect(problemaDeOpciones([opcionesDelRenglon(catalogo, renglon('1'))])).toContain('Renglón 1');
    expect(opcionesDelRenglon(catalogo, elegido)).toMatchObject({ falta: false, resumen: ['Fresa ×3'] });
    expect(opcionesDelRenglon(catalogo, { ...elegido, cantidad: '2' })?.falta).toBe(true);
    expect(comoCarrito(elegido, 'Split').preparados).toEqual([tresDeFresa]);
  });

  it('sin cantidad escrita no se puede elegir todavía', () => {
    expect(opcionesDelRenglon(catalogo, renglon(''))).toMatchObject({ sinCantidad: true, falta: false });
  });
});
