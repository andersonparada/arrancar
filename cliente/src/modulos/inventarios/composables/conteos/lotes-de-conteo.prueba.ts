import { describe, expect, it } from 'vitest';
import type { Articulo, Lote } from '../../servicios/articulos.api';
import type { LineaDeConteo } from '../../servicios/conteos.api';
import { articuloDelCodigo, filtrarLotes, lineaDelLote } from './lotes-de-conteo';

const lote = (datos: Partial<Lote>): Lote => ({
  id: 'l1',
  articuloId: 'a1',
  codigo: 'L1',
  fechaDeVencimiento: null,
  fechaDeFabricacion: null,
  observaciones: null,
  ...datos,
});
const articulo = { id: 'a1', codigo: 'IVE', nombre: 'Ivermectina', unidadBaseNombre: 'Frasco' };
const linea = (datos: Partial<LineaDeConteo>): LineaDeConteo =>
  ({ articuloId: 'a1', loteId: 'l1', loteCodigo: 'L1', contado: '3', ...datos }) as LineaDeConteo;

describe('lineaDelLote', () => {
  it('usa la línea del conteo si el lote ya estaba en la lista', () => {
    const existente = linea({});
    expect(lineaDelLote(articulo, lote({}), [existente])).toBe(existente);
  });
  it('arma una línea sin contar y con existencia 0 si el lote no estaba (existía con 0)', () => {
    const nueva = lineaDelLote(articulo, lote({ id: 'l2', codigo: 'L2' }), [linea({})]);
    expect(nueva).toMatchObject({
      articuloId: 'a1',
      loteId: 'l2',
      loteCodigo: 'L2',
      existenciaTeorica: '0',
      contado: null,
    });
    expect(nueva.unidadBaseNombre).toBe('Frasco');
  });
});

describe('articuloDelCodigo', () => {
  const articulos = [{ id: 'a1', codigo: 'IVE', codigoDeBarras: '7501', manejaLotes: true }] as Articulo[];
  it('halla el artículo por su código o su código de barras', () => {
    expect(articuloDelCodigo(articulos, 'ive')?.id).toBe('a1');
    expect(articuloDelCodigo(articulos, '7501')?.id).toBe('a1');
    expect(articuloDelCodigo(articulos, '9999')).toBeNull();
  });
});

describe('filtrarLotes', () => {
  it('filtra por código y ordena', () => {
    const lotes = [
      lote({ id: 'b', codigo: 'B-2' }),
      lote({ id: 'a', codigo: 'A-1' }),
      lote({ id: 'c', codigo: 'B-1' }),
    ];
    expect(filtrarLotes(lotes, 'b').map((l) => l.id)).toEqual(['c', 'b']);
    expect(filtrarLotes(lotes, '').map((l) => l.id)).toEqual(['a', 'c', 'b']);
  });
});
