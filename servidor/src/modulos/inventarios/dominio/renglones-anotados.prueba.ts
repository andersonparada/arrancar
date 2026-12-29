import { describe, expect, it } from 'vitest';
import { DocumentoInvalido, LoteObligatorio } from './errores-de-kardex.js';
import { exigirLotesComoSeAnotaron } from './renglones-anotados.js';

const articulos = (manejaLotes: boolean) => new Map([['a', { codigo: 'ABONO', manejaLotes }]]);
const anotado = (loteId: string | null) => [{ articuloId: 'a', loteId }];

describe('el lote de lo anotado sin precio', () => {
  it('pasa cuando coincide con lo que maneja el artículo', () => {
    expect(() => exigirLotesComoSeAnotaron(anotado(null), articulos(false))).not.toThrow();
    expect(() => exigirLotesComoSeAnotaron(anotado('l'), articulos(true))).not.toThrow();
  });

  it('no deja cargar sin lote un artículo que ahora lo pide, ni con lote uno que no lo maneja', () => {
    expect(() => exigirLotesComoSeAnotaron(anotado(null), articulos(true))).toThrow(LoteObligatorio);
    expect(() => exigirLotesComoSeAnotaron(anotado('l'), articulos(false))).toThrow(DocumentoInvalido);
  });
});
