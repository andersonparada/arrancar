import { describe, expect, it } from 'vitest';
import { tituloDeDocumento } from './detalles-de-documento';

describe('el nombre de un documento', () => {
  it('lo devuelto de un cheque rechazado cita su recibo y nunca dice «Factura»', () => {
    const documento = { serie: null, numero: '12/2026', reciboDeOrigen: 'CV-88' };

    for (const tipo of ['devolucion_por_cobrar', 'devolucion_por_cobrar_de_control']) {
      expect(tituloDeDocumento({ ...documento, tipo })).toBe('Dinero devuelto 12/2026 (recibo CV-88)');
    }
  });

  it('los demás llevan serie y número', () => {
    expect(tituloDeDocumento({ tipo: 'factura', serie: 'A', numero: '123' })).toBe('Factura A-123');
  });
});
