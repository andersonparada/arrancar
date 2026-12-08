import { describe, expect, it } from 'vitest';
import { esperadoDelTurno, type PartidaDelTurno } from './esperado-del-turno.js';

const partida = (cambios: Partial<PartidaDelTurno>): PartidaDelTurno => ({
  origen: 'pago_de_venta',
  medioId: 'efectivo',
  clase: 'efectivo',
  montoEnCentavos: 0,
  ...cambios,
});

describe('esperadoDelTurno (§5.2)', () => {
  it('sin nada más, lo esperado es el fondo', () => {
    expect(esperadoDelTurno(10000, [])).toEqual({ efectivoEnCentavos: 10000, chequesEnCentavos: 0, otrosMedios: [] });
  });

  it('suma ventas, abonos e ingresos y resta gastos, retiros, compras, depósitos, traslados y devoluciones', () => {
    const entran = [
      partida({ montoEnCentavos: 50000 }),
      partida({ origen: 'abono_de_cartera', montoEnCentavos: 2000 }),
      partida({ origen: 'ingreso', montoEnCentavos: 1000 }),
    ];
    const salen = (['gasto', 'retiro', 'compra_de_inventario', 'deposito', 'traslado', 'devolucion'] as const).map(
      (origen) => partida({ origen, montoEnCentavos: 100 }),
    );

    expect(esperadoDelTurno(10000, [...entran, ...salen]).efectivoEnCentavos).toBe(10000 + 53000 - 600);
  });

  it('los cheques van aparte del efectivo y sin fondo', () => {
    const cheque = { medioId: 'cheque', clase: 'cheque' } as const;
    const esperado = esperadoDelTurno(10000, [
      partida({ ...cheque, montoEnCentavos: 30000 }),
      partida({ ...cheque, origen: 'deposito', montoEnCentavos: 12000 }),
    ]);

    expect(esperado).toMatchObject({ efectivoEnCentavos: 10000, chequesEnCentavos: 18000 });
  });

  it('los medios que no son efectivo se suman por medio y no entran a la ecuación', () => {
    const tarjeta = { medioId: 'tarjeta', clase: 'otro' } as const;
    const esperado = esperadoDelTurno(0, [
      partida({ ...tarjeta, montoEnCentavos: 5000 }),
      partida({ ...tarjeta, origen: 'abono_de_cartera', montoEnCentavos: 1500 }),
    ]);

    expect(esperado.efectivoEnCentavos).toBe(0);
    expect(esperado.otrosMedios).toEqual([{ medioId: 'tarjeta', esperadoEnCentavos: 6500 }]);
  });
});
