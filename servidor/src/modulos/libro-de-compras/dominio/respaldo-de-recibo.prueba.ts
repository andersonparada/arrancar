import { describe, expect, it } from 'vitest';
import type { DocumentoDeCompra } from './documento-de-compra.js';
import {
  AVISO_DE_FACTURA_TARDIA,
  avisoDeFacturaTardia,
  avisoDeRedondeo,
  diferenciaDeRedondeo,
  exigirRecibible,
  exigirSinRetenciones,
  lineasConElRedondeo,
  rebajaDeLinea,
  recibosEnOrden,
} from './respaldo-de-recibo.js';

const linea = { combustible: null, idp: 0, esActivoFijo: false, iva: 0, ivaNoAcreditable: 0 };
const documento = (cambios: Record<string, unknown> = {}) =>
  ({
    tipo: 'recibo',
    numero: '7',
    proveedorId: 'p1',
    fechaEmision: '2026-11-01',
    regimenIvaDeLaEmpresa: 'general',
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
    expect(recibir({ tipo: 'factura' })).toThrow(/solo se le anota.*avise a su contador/i);
    expect(recibir({ moneda: 'USD' })).toThrow(/otra moneda/);
    expect(recibir({ lineas: [{ ...linea, esActivoFijo: true }] })).toThrow(/activos fijos/);
    expect(recibir({ lineas: [{ ...linea, idp: 1 }] })).toThrow(/combustible/);
    expect(recibir({ retenciones: [{ monto: 5 }] })).toThrow(/retenciones/);
    expect(recibir({}, 'A-123')).toThrow(/ya tiene la factura A-123/);
  });

  it('admite hasta un quetzal de redondeo, de más o de menos, y dice las dos cifras si pasa', () => {
    expect(diferenciaDeRedondeo([56_000, 33_600, 22_400], 112_005)).toBe(5);
    expect(diferenciaDeRedondeo([112_000], 111_900)).toBe(-100);
    expect(() => diferenciaDeRedondeo([56_000, 56_000], 112_101)).toThrow(
      /Q 1,121.01.*2 recibos \(Q 1,120.00\).*diferencia de Q 1.01/,
    );
    expect(avisoDeRedondeo(0)).toEqual([]);
    expect(avisoDeRedondeo(5)[0]).toContain('Q 0.05 más que los recibos');
    expect(avisoDeRedondeo(-5)[0]).toContain('Q 0.05 menos');
  });

  it('suma la diferencia a la línea gravada mayor, o a la exenta si no hay gravadas', () => {
    const montos = (total: number, exento = 0) => ({ total, exento, otrosImpuestos: 0 });
    expect(lineasConElRedondeo([montos(33_600), montos(56_000), montos(90_000, 90_000)], 5)).toEqual([
      montos(33_600),
      montos(56_005),
      montos(90_000, 90_000),
    ]);
    expect(lineasConElRedondeo([montos(500, 500)], -5)).toEqual([montos(495, 495)]);
  });

  it('no deja la factura si hay que retener', () => {
    expect(() => exigirSinRetenciones(documento())).not.toThrow();
    expect(() => exigirSinRetenciones(documento({ retenciones: [{ monto: 1 }] }))).toThrow(/retener/);
  });

  it('ordena los recibos del más antiguo al más nuevo y rechaza los que no pueden ir juntos', () => {
    const viejo = documento({ numero: '1', fechaEmision: '2026-10-05' });
    expect(recibosEnOrden([documento(), viejo], 200).map((r) => r.numero)).toEqual(['1', '7']);
    expect(() => recibosEnOrden([documento(), documento({ proveedorId: 'p2' })], 200)).toThrow(/otro proveedor/);
    const sinCredito = documento({ regimenIvaDeLaEmpresa: 'pequeno_contribuyente' });
    expect(() => recibosEnOrden([documento(), sinCredito], 200)).toThrow(/regímenes distintos/);
    expect(() => recibosEnOrden([documento(), documento()], 1)).toThrow(/más de 1 líneas/);
  });

  it('rebaja solo el IVA acreditable y avisa de la factura emitida después del plazo', () => {
    expect(rebajaDeLinea({ iva: 12_000, ivaNoAcreditable: 0 })).toBe(12_000);
    expect(rebajaDeLinea({ iva: 12_000, ivaNoAcreditable: 12_000 })).toBe(0);
    expect(avisoDeFacturaTardia('2027-02-10', '2027-04-30')).toEqual([]);
    expect(avisoDeFacturaTardia('2027-02-10', '2027-05-01')).toEqual([AVISO_DE_FACTURA_TARDIA]);
  });
});
