import { describe, expect, it } from 'vitest';
import { armarReporteDeDirectos } from '../aplicacion/apoyo/cobros/armar-reporte-de-directos.js';
import { BASE, fila, RANGO, SIN_SALDO } from '../aplicacion/apoyo/cobros/reporte-de-directos.soporte.js';
import { hojaDeDirectos } from './excel-de-efectivo.js';

describe('Excel de «Cobrado sin caja ni banco»', () => {
  it('el cheque rechazado de un período anterior va en su hoja y resta en el cuadre', () => {
    const base = fila(
      { fecha: '2026-01-31', medio: 'efectivo', montoCentavos: 50000 },
      { contabaAlHasta: false, anulacion: null },
    );
    const rechazo = { fecha: '2026-02-09', motivo: 'Sin fondos', movimientoId: null };
    const cobro = { ...base.cobro, medio: 'cheque' as const, estado: 'rechazado' as const, rechazo };
    const saldo = { efectivo: '0.00', cheques: '0.00' };
    const hoja = hojaDeDirectos({
      ...armarReporteDeDirectos(RANGO, {
        ...BASE,
        filas: [{ ...base, cobro, rechazadoPor: 'Berta' }],
        antes: { ...SIN_SALDO, porDepositarCentavos: 50000 },
      }),
      dineroGuardado: { saldoAnterior: saldo, movimientos: [], saldoFinal: saldo },
      depositosPorRevisar: [],
    });
    const rechazados = hoja.hojasAdicionales!.find(({ nombre }) => nombre === 'Rechazados de antes')!;
    expect(rechazados.filas).toEqual([
      expect.objectContaining({
        monto: '500.00',
        rechazado: '2026-02-09',
        motivoDelRechazo: 'Sin fondos',
        rechazadoPor: 'Berta',
      }),
    ]);
    expect(hoja.notas).toContain('Rechazado de recibos anteriores: 500.00');
    expect(hoja.notas).toContain('Diferencia por revisar: 0.00');
  });
});
