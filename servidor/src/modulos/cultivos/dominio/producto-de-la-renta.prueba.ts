import { describe, expect, it } from 'vitest';
import { elegirProductoDeLaRenta } from './producto-de-la-renta.js';
import { precioDeCatalogo, principalDelDestino } from './producto-principal.js';
import type { PapelDeProducto } from './productos-de-cultivo.js';

const producto = (articuloId: string, destinoId: string | null, precioDeReferencia: string | null = '1') => ({
  ...{ articuloId, destinoId, precioDeReferencia },
  papel: 'principal',
});

type Cosecha = [string, PapelDeProducto?];

const elegir = (cosechados: Cosecha[], cambios: { principalDeHoy?: string | null; delContrato?: string | null } = {}) =>
  elegirProductoDeLaRenta({
    cosechados: new Map(cosechados.map(([id, papel = 'principal']) => [id, papel])),
    principalDeHoy: 'maiz',
    delContrato: 'maiz',
    ...cambios,
  });

const FRIJOL: Cosecha = ['frijol', 'coproducto'];

describe('el producto de la renta al cerrar sin devengos', () => {
  it('manda el artículo del contrato si se cosechó, aunque sea subproducto', () => {
    expect(elegir([['maiz'], FRIJOL])).toEqual({ articuloId: 'maiz', situacion: 'pactado', otros: ['frijol'] });
    expect(elegir([['rastrojo', 'subproducto']], { delContrato: 'rastrojo' })).toMatchObject({ situacion: 'pactado' });
  });

  it('sin el pactado, el que se cosechó como principal gana al principal de hoy', () => {
    expect(elegir([['silo'], FRIJOL], { principalDeHoy: 'frijol' })).toEqual({
      articuloId: 'silo',
      situacion: 'otro_del_pactado',
      otros: ['frijol'],
    });
    expect(elegir([['silo']], { delContrato: null })).toMatchObject({ situacion: 'sin_articulo' });
  });

  it('con varios cosechados como principal decide el de hoy; si ninguno lo es, no se escoge', () => {
    expect(elegir([['silo'], ['elote']], { principalDeHoy: 'elote' })).toMatchObject({ articuloId: 'elote' });
    expect(elegir([['silo'], ['elote']])).toEqual({
      articuloId: 'maiz',
      situacion: 'varios',
      otros: ['silo', 'elote'],
    });
  });

  it('sin ninguno como principal: el de hoy, el único o ninguno', () => {
    const ayote: Cosecha = ['ayote', 'coproducto'];

    expect(elegir([FRIJOL, ayote], { principalDeHoy: 'ayote' })).toMatchObject({ articuloId: 'ayote' });
    expect(elegir([FRIJOL])).toMatchObject({ articuloId: 'frijol', situacion: 'otro_del_pactado' });
    expect(elegir([FRIJOL, ayote])).toMatchObject({ situacion: 'varios' });
  });

  it('sin cosecha, o solo con un subproducto ajeno al contrato, no hay de qué', () => {
    expect(elegir([])).toEqual({ articuloId: 'maiz', situacion: 'sin_cosecha', otros: [] });
    expect(elegir([['rastrojo', 'subproducto']], { delContrato: null })).toMatchObject({ situacion: 'sin_cosecha' });
  });
});

describe('el destino en el catálogo', () => {
  const delCultivo = [
    producto('maiz', 'semilla', '120'),
    producto('maiz', 'grano', '175'),
    producto('silo', null, '9'),
  ];

  it('con un principal por destino sale el del destino', () => {
    expect(principalDelDestino(delCultivo, 'grano')?.precioDeReferencia).toBe('175');
    expect(principalDelDestino(delCultivo, null)?.articuloId).toBe('silo');
  });

  it.each([
    { caso: 'la fila del destino', articuloId: 'maiz', destinoId: 'grano', precio: '175' },
    { caso: 'sin fila del destino, la que no tiene destino', articuloId: 'silo', destinoId: 'grano', precio: '9' },
    { caso: 'nunca la de otro destino', articuloId: 'maiz', destinoId: 'elote', precio: null },
    { caso: 'sin destino en el ciclo, solo la fila sin destino', articuloId: 'maiz', destinoId: null, precio: null },
  ])('el precio es el de $caso', ({ articuloId, destinoId, precio }) => {
    expect(precioDeCatalogo(delCultivo, { articuloId, destinoId })).toBe(precio);
  });

  it('una fila del destino sin precio no salta a otra', () => {
    const sinPrecio = [producto('maiz', 'grano', null), producto('maiz', null, '120')];

    expect(precioDeCatalogo(sinPrecio, { articuloId: 'maiz', destinoId: 'grano' })).toBeNull();
  });
});
