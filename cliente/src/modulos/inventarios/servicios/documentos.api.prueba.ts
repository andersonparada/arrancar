import { describe, expect, it } from 'vitest';
import { idParaAnular } from './documentos.api';

describe('id para anular un documento', () => {
  it('la recepción de un traslado se anula por su salida', () => {
    expect(idParaAnular({ id: 'entrada', clase: 'entrada_de_traslado', documentoRelacionadoId: 'salida' })).toBe(
      'salida',
    );
  });

  it('los demás documentos se anulan por su propio id', () => {
    expect(idParaAnular({ id: 'a', clase: 'salida_de_traslado', documentoRelacionadoId: 'b' })).toBe('a');
    expect(idParaAnular({ id: 'a', clase: 'entrada_manual', documentoRelacionadoId: null })).toBe('a');
  });
});
