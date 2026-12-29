import { describe, expect, it } from 'vitest';
import { rangoDelMes, ventasSinFacturaDe, type LineaSinFactura } from './ventas-sin-factura.js';

const linea = (cambios: Partial<LineaSinFactura> = {}): LineaSinFactura => ({
  ...{ ventaId: 'venta', numero: 1, fechaDeEntrega: '2026-05-04', clienteId: 'cliente', nombreDelCliente: 'Vecina' },
  ...{ estadoFiscal: 'por_certificar', totalCentavos: 112_000, pagadoCentavos: 112_000, conIva: true },
  ...{ cerradaEl: null, ajustada: false, esServicio: false, claseFiscal: 'gravada', conceptoDeIngresoId: 'maiz' },
  lineaCentavos: 112_000,
  ...cambios,
});

const unica = (...lineas: LineaSinFactura[]) => ventasSinFacturaDe(lineas)[0]!;

describe('lo que se ajusta a fin de mes', () => {
  it('separa el ingreso del IVA pendiente', () => {
    expect(unica(linea())).toMatchObject({
      ingresos: [{ conceptoDeIngresoId: 'maiz', montoCentavos: 100_000 }],
      ivaCentavos: 12_000,
      ivaExigibleCentavos: 12_000,
    });
  });

  it('redondea el IVA una sola vez entre conceptos y todo suma el total', () => {
    const lineas = ['a', 'b', 'c'].map((conceptoDeIngresoId) =>
      linea({ conceptoDeIngresoId, lineaCentavos: 500, totalCentavos: 1_500, pagadoCentavos: 1_500 }),
    );
    const venta = unica(...lineas);

    expect(venta.ivaCentavos).toBe(161);
    expect(venta.ingresos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0)).toBe(1_339);
  });

  it('lo exento y el régimen sin débito van enteros a ventas', () => {
    expect(unica(linea({ claseFiscal: 'exenta' })).ivaCentavos).toBe(0);
    expect(unica(linea({ conIva: false })).ingresos[0]!.montoCentavos).toBe(112_000);
  });

  it('un servicio al crédito todavía no es exigible; pagado en parte, lo es en esa parte', () => {
    const servicio = { esServicio: true, lineaCentavos: 56_000, totalCentavos: 56_000 };

    expect(unica(linea({ ...servicio, pagadoCentavos: 0 }))).toMatchObject({
      ivaCentavos: 6_000,
      ivaExigibleCentavos: 0,
    });
    expect(unica(linea({ ...servicio, pagadoCentavos: 28_000 })).ivaExigibleCentavos).toBe(3_000);
  });

  it('el mes va del primero al último día', () => {
    expect(rangoDelMes('2028-02')).toEqual({ inicio: '2028-02-01', fin: '2028-02-29' });
    expect(rangoDelMes('2026-12')).toEqual({ inicio: '2026-12-01', fin: '2026-12-31' });
  });
});
