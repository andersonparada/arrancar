import { describe, expect, it } from 'vitest';
import type { CobroDirectoDelRango } from '../../puertos/puertos-del-efectivo-directo.js';
import { armarReporteDeDirectos } from './armar-reporte-de-directos.js';
import { BASE, fila, RANGO, SIN_SALDO } from './reporte-de-directos.soporte.js';

/** Un cheque directo rechazado el `fechaDeRechazo`; `depositado` si ya había salido de «Valores por depositar». */
function rechazado(
  { fecha, montoCentavos, fechaDeRechazo }: { fecha: string; montoCentavos: number; fechaDeRechazo: string },
  { depositado = false } = {},
): CobroDirectoDelRango {
  const base = fila(
    { fecha, medio: 'efectivo', montoCentavos },
    { contabaAlHasta: fechaDeRechazo > RANGO.hasta, anulacion: null },
  );
  const cobro = {
    ...base.cobro,
    medio: 'cheque' as const,
    estado: 'rechazado' as const,
    depositoDeEfectivoId: depositado ? 'deposito' : null,
    rechazo: { fecha: fechaDeRechazo, motivo: 'Sin fondos', movimientoId: null },
  };
  return { ...base, cobro, rechazadoPor: 'Berta' };
}

describe('reporte de cobros directos con cheques rechazados', () => {
  const armar = (filas: CobroDirectoDelRango[], antes: number, alFinal: number) =>
    armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas,
      antes: { ...SIN_SALDO, porDepositarCentavos: antes },
      alFinal: { ...SIN_SALDO, porDepositarCentavos: alFinal },
    });

  it('cobrado en el período y rechazado después: sale marcado y suma en lo cobrado', () => {
    const reporte = armar(
      [rechazado({ fecha: '2026-02-05', montoCentavos: 500, fechaDeRechazo: '2026-03-02' })],
      0,
      500,
    );
    expect(reporte.cobros[0]).toMatchObject({ rechazo: { fecha: '2026-03-02' }, rechazadoPor: 'Berta' });
    expect(reporte.cuadre).toMatchObject({ cobrado: '5.00', rechazadoDeRecibosAnteriores: '0.00', depositado: '0.00' });
  });

  it('cobrado y rechazado dentro del período: sale marcado y no suma ni resta', () => {
    const reporte = armar([rechazado({ fecha: '2026-02-05', montoCentavos: 500, fechaDeRechazo: '2026-02-09' })], 0, 0);
    expect(reporte.cobros).toHaveLength(1);
    expect(reporte.cuadre).toMatchObject({ cobrado: '0.00', rechazadoDeRecibosAnteriores: '0.00', depositado: '0.00' });
    expect(reporte.cuadre.diferenciaPorRevisar).toBe('0.00');
    expect(reporte.rechazadosDePeriodosAnteriores).toEqual([]);
  });

  it('cobrado antes y rechazado dentro: tiene su sección y resta, salvo que ya estuviera depositado', () => {
    const anterior = { fecha: '2026-01-31', fechaDeRechazo: '2026-02-09' };
    const reporte = armar(
      [
        rechazado({ ...anterior, montoCentavos: 500 }),
        rechazado({ ...anterior, montoCentavos: 900 }, { depositado: true }),
      ],
      500,
      0,
    );
    expect(reporte.cobros).toEqual([]);
    expect(reporte.anuladosDePeriodosAnteriores).toEqual([]);
    expect(reporte.rechazadosDePeriodosAnteriores.map(({ monto }) => monto)).toEqual(['5.00', '9.00']);
    expect(reporte.cuadre).toMatchObject({ rechazadoDeRecibosAnteriores: '5.00', diferenciaPorRevisar: '0.00' });
    expect(reporte.avisos).toEqual([]);
  });
});
