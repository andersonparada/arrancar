import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DocumentoPorCobrar } from '../servicios/tipos';
import { detallesDeMontos, tituloDeDocumento } from './detalles-de-documento';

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

describe('los montos de un saldo inicial', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const montos = (rebajadoAntesDelInicio: string | null) =>
    detallesDeMontos({
      ...{ clase: 'cargo', total: '11200.00', aplicado: '0.00', saldo: '1200.00', rebajadoAntesDelInicio },
    } as DocumentoPorCobrar).map(({ etiqueta, valor }) => `${etiqueta}: ${valor.replace(/\s/g, ' ')}`);

  it('separan lo cobrado antes de la fecha de inicio', () => {
    expect(montos('10000.00')).toEqual([
      'Total: Q 11,200.00',
      'Cobrado o rebajado antes de la fecha de inicio: Q 10,000.00',
      'Cobrado o rebajado: Q 0.00',
      'Saldo por cobrar: Q 1,200.00',
    ]);
    expect(montos(null)).toHaveLength(3);
    expect(montos('0.00')).toHaveLength(3);
  });
});
