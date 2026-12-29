import { describe, expect, it } from 'vitest';
import type { DocumentoDeCompra } from './documento-de-compra.js';
import {
  AVISO_DE_FACTURA_TARDIA,
  avisoDeFacturaTardia,
  exigirMismaDeuda,
  exigirRecibible,
  rebajaDeLinea,
} from './respaldo-de-recibo.js';

const linea = { combustible: null, idp: 0, esActivoFijo: false, iva: 0, ivaNoAcreditable: 0 };
const documento = (cambios: Record<string, unknown> = {}) =>
  ({
    tipo: 'recibo',
    moneda: 'GTQ',
    lineas: [linea],
    retenciones: [],
    totales: { total: 112_000 },
    ...cambios,
  }) as unknown as DocumentoDeCompra;

const recibir =
  (cambios: Record<string, unknown> = {}, facturaQueLoRespalda: string | null = null) =>
  () =>
    exigirRecibible({ documento: documento(cambios), estado: 'vigente', facturaQueLoRespalda });

describe('respaldo de un recibo', () => {
  it('admite un recibo vigente en quetzales sin factura', () => {
    expect(recibir()).not.toThrow();
  });

  it('rechaza lo que todavía no se enlaza y dice a quién avisar', () => {
    expect(recibir({ tipo: 'factura' })).toThrow(/Solo se le anota.*avise a su contador/);
    expect(recibir({ moneda: 'USD' })).toThrow(/otra moneda/);
    expect(recibir({ lineas: [{ ...linea, esActivoFijo: true }] })).toThrow(/activos fijos/);
    expect(recibir({ lineas: [{ ...linea, idp: 1 }] })).toThrow(/combustible/);
    expect(recibir({ retenciones: [{ monto: 5 }] })).toThrow(/retenciones/);
    expect(recibir({}, 'A-123')).toThrow(/ya tiene la factura A-123/);
  });

  it('exige el mismo total y que no haya que retener', () => {
    const recibo = documento();
    expect(() => exigirMismaDeuda(recibo, documento())).not.toThrow();
    expect(() => exigirMismaDeuda(recibo, documento({ totales: { total: 112_001 } }))).toThrow(/Q1120.00/);
    expect(() => exigirMismaDeuda(recibo, documento({ retenciones: [{ monto: 1 }] }))).toThrow(/retener/);
  });

  it('rebaja solo el IVA acreditable y avisa de la factura emitida después del plazo', () => {
    expect(rebajaDeLinea({ iva: 12_000, ivaNoAcreditable: 0 })).toBe(12_000);
    expect(rebajaDeLinea({ iva: 12_000, ivaNoAcreditable: 12_000 })).toBe(0);
    expect(avisoDeFacturaTardia('2027-02-10', '2027-04-30')).toEqual([]);
    expect(avisoDeFacturaTardia('2027-02-10', '2027-05-01')).toEqual([AVISO_DE_FACTURA_TARDIA]);
  });
});
