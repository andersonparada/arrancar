import { describe, expect, it } from 'vitest';
import {
  admiteRetencionDeSaldoInicial,
  avisosDeRetencionInicial,
  referenciaDelSaldo,
  type RetencionPorAvisar,
} from './retencion-de-saldo-inicial.js';

const retencion = (cambios: Partial<RetencionPorAvisar> = {}): RetencionPorAvisar => ({
  impuesto: 'isr',
  montoCentavos: 50_000,
  fechaEmision: '2025-11-15',
  totalCentavos: 1_120_000,
  saldoAlInicioCentavos: 1_120_000,
  fechaDeInicio: '2026-01-01',
  referenciaDelDocumento: 'A-1',
  referenciaDeLaRetencion: null,
  ...cambios,
});

describe('retención sobre un saldo inicial', () => {
  it('solo la admiten factura, factura cambiaria y nota de débito de la carga', () => {
    const de = (tipo: string, origen: 'saldo_inicial' | 'libro_de_ventas' = 'saldo_inicial') =>
      admiteRetencionDeSaldoInicial({ tipo, origen });
    expect(['factura', 'factura_cambiaria', 'nota_de_debito'].every((tipo) => de(tipo))).toBe(true);
    expect(de('otro_cargo')).toBe(false);
    expect(de('factura', 'libro_de_ventas')).toBe(false);
  });

  it('la referencia es serie y número y, si pasan de 60 caracteres, solo el número', () => {
    const serie = 'S'.repeat(30);
    expect(referenciaDelSaldo({ serie, numero: '9'.repeat(29) })).toHaveLength(60);
    expect(referenciaDelSaldo({ serie, numero: '9'.repeat(30) })).toBe('9'.repeat(30));
  });

  it('avisa la doble rebaja, el mes del documento y una referencia distinta, sin bloquear', () => {
    const conDiferencia = avisosDeRetencionInicial(retencion({ saldoAlInicioCentavos: 1_052_000 }));
    expect(conDiferencia[0]).toContain('menor que el total del documento en Q680.00');
    expect(conDiferencia[1]).toContain('no entra en ningún ISR mensual de Arrancar: el documento es de 11/2025');
    expect(avisosDeRetencionInicial(retencion({ impuesto: 'iva' }))).toEqual([
      expect.stringContaining('de un documento de 11/2025, anterior a la fecha de inicio'),
    ]);
    expect(avisosDeRetencionInicial(retencion({ fechaEmision: '2026-01-02' }))).toEqual([]);
    const [referencia] = avisosDeRetencionInicial(retencion({ referenciaDeLaRetencion: 'B-7' }));
    expect(referencia).toContain('(«B-7») no es la del documento (A-1)');
  });
});
