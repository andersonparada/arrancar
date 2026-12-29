import { describe, expect, it } from 'vitest';
import { avisosDeRecibosSinFactura, type ReciboSinFactura } from './recibos-sin-factura.js';

const recibo = (proveedorId: string, totalCentavos: number, fechaEmision: string): ReciboSinFactura => ({
  proveedorId,
  nit: '1234567',
  totalCentavos,
  fechaEmision,
});

const RECIBOS = [
  recibo('a', 100_000, '2026-11-23'),
  recibo('a', 100_000, '2026-12-01'),
  recibo('b', 100_000, '2026-12-02'),
  recibo('b', 45_000, '2026-12-03'),
];

describe('avisos de recibos sin factura', () => {
  it('pide las facturas con cuántos recibos, de cuántos proveedores, cuánto suman y los días del más antiguo', () => {
    expect(avisosDeRecibosSinFactura(RECIBOS, { hoy: '2026-12-31', conCredito: true })).toEqual([
      {
        codigo: 'recibos_sin_factura',
        cantidad: 4,
        mensaje:
          'Pida estas facturas: 4 recibos de 2 proveedores por Q 3,450.00. El más antiguo tiene 38 días. ' +
          'Sin factura a nombre y NIT de la empresa no hay crédito fiscal.',
      },
    ]);
  });

  it('sin régimen general no habla de crédito, y los proveedores sin NIT van aparte', () => {
    const avisos = avisosDeRecibosSinFactura([RECIBOS[0]!, { ...recibo('c', 5_000, '2026-12-05'), nit: null }], {
      hoy: '2026-11-24',
      conCredito: false,
    });

    expect(avisos.map(({ mensaje }) => mensaje)).toEqual([
      'Pida estas facturas: 1 recibo de 1 proveedor por Q 1,000.00. El más antiguo tiene 1 día.',
      '1 recibo es de un proveedor sin NIT. Pregunte a su contador si corresponde factura especial.',
    ]);
  });

  it('sin recibos no avisa', () => {
    expect(avisosDeRecibosSinFactura([], { hoy: '2026-12-31', conCredito: true })).toEqual([]);
  });
});
