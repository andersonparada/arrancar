import { describe, expect, it } from 'vitest';
import type { LineaDelLibro } from '../../servicios/compras.api';
import { paraLigar } from './usar-lineas-del-libro';

const linea = (id: string) =>
  ({
    lineaDeDocumentoId: id,
    documentoDeCompraId: `doc-${id}`,
    numeroDeLinea: 1,
    descripcion: '2 novillos',
    total: '9000.00',
    proveedor: 'Ganadera',
  }) as LineaDelLibro;

describe('ligar líneas del Libro a una compra de ganado', () => {
  it('manda de cada línea marcada solo los dos identificadores que admite el servidor', () => {
    expect(paraLigar([linea('a'), linea('b')], ['b'])).toEqual([
      { lineaDeDocumentoId: 'b', documentoDeCompraId: 'doc-b' },
    ]);
  });
});
