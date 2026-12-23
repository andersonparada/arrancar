import { describe, expect, it } from 'vitest';
import { compraDeLaParte } from './compra-del-costo.js';
import type { LineaCapitalizable } from './linea-capitalizable.js';

const linea: LineaCapitalizable = {
  lineaId: 'linea-1',
  documentoId: 'doc-1',
  tipoDeDocumento: 'factura',
  documentoVigente: true,
  fechaEmision: '2026-02-10',
  esActivoFijo: true,
  costoCentavos: 1_000,
  descartada: false,
  facturaCapitalizada: false,
  capitalizadoCentavos: 0,
  conceptoId: 'concepto-1',
  ivaNoAcreditableCentavos: 100,
  emisionDeLaFacturaAfectada: null,
};

describe('el IVA no acreditable de un costo parcial', () => {
  it('va por acumulado: en tres partes que no dividen exacto suma la línea al centavo', () => {
    const partes = [333, 333, 334];
    let antes = 0;
    const ivas = partes.map((montoCentavos) => {
      const { ivaNoAcreditableCentavos } = compraDeLaParte(linea, { antes, montoCentavos });
      antes += montoCentavos;
      return ivaNoAcreditableCentavos;
    });

    expect(ivas).toEqual([33, 34, 33]);
    expect(ivas.reduce((suma, iva) => suma + iva)).toBe(100);
  });

  it('en una nota de crédito los montos van en positivo y dice que es nota', () => {
    const nota = { ...linea, tipoDeDocumento: 'nota_de_credito', esActivoFijo: false };

    expect(compraDeLaParte(nota, { antes: 0, montoCentavos: -500 })).toMatchObject({
      esNotaDeCredito: true,
      enPuente: false,
      costoCentavos: 500,
      ivaNoAcreditableCentavos: 50,
    });
  });
});
