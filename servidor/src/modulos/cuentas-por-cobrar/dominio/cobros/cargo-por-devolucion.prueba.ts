import { describe, expect, it } from 'vitest';
import { cargosPorLoDevuelto, type LineaDevuelta } from './cargo-por-devolucion.js';

const recibo = { id: 'r1', clienteId: 'c', numeroImpreso: 'CV-88', numero: 88 };
const deControl = { ...recibo, id: 'r2', claseDeRecibo: 'pago_de_control' as const };
const linea: LineaDevuelta = {
  lineaId: 'l1',
  devolucionId: 'd',
  cobroId: 'r1',
  numero: '12/2026',
  fecha: '2026-03-02',
  medio: 'efectivo',
  montoCentavos: 200_000,
};

describe('los cargos por lo devuelto de un cheque rechazado', () => {
  it('uno por línea, con la clase de su recibo y la fecha mayor entre rechazo y devolución', () => {
    const lineas = [linea, { ...linea, lineaId: 'l2', cobroId: 'r2', fecha: '2026-03-07' }];

    const cargos = cargosPorLoDevuelto([{ ...recibo, claseDeRecibo: 'cobro' }, deControl], lineas, '2026-03-05');

    expect(cargos).toMatchObject([
      { tipo: 'devolucion_por_cobrar', fecha: '2026-03-05', montoCentavos: 200_000, recibo: 'CV-88' },
      { tipo: 'devolucion_por_cobrar_de_control', fecha: '2026-03-07', devolucionDeSaldoId: 'l2' },
    ]);
  });

  it('no cobra lo que la devolución tomó de otro recibo', () => {
    const ajena = { ...linea, cobroId: 'otro' };
    expect(cargosPorLoDevuelto([{ ...recibo, claseDeRecibo: 'cobro' }], [ajena], '2026-03-05')).toEqual([]);
  });
});
