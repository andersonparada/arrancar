import { describe, expect, it } from 'vitest';
import type { CobroDirectoDelRango } from '../../puertos/puertos-del-efectivo-directo.js';
import { armarReporteDeDirectos } from './armar-reporte-de-directos.js';

const RANGO = { desde: '2026-02-01', hasta: '2026-02-28' };
const SIN_SALDO = { porDepositarCentavos: 0, devueltoEnEfectivoCentavos: 0, sinReciboCentavos: 0 };
const ANULACION = { fecha: '2026-02-02', motivo: 'Error', anuladoPor: 'Ana', autorizadoPor: 'Berta' };

function fila(
  { fecha, medio, montoCentavos }: { fecha: string; medio: 'efectivo' | 'transferencia'; montoCentavos: number },
  baja: Pick<CobroDirectoDelRango, 'contabaAlHasta' | 'anulacion'> = { contabaAlHasta: false, anulacion: ANULACION },
): CobroDirectoDelRango {
  const rechazadoPor = null;
  return {
    cobro: {
      id: crypto.randomUUID(),
      clienteId: 'cliente',
      numeracionId: null,
      numero: 1,
      anioDeNumero: 2026,
      numeroImpreso: null,
      forma: 'directo',
      medio,
      fecha,
      montoCentavos,
      movimientoId: null,
      referencia: null,
      bancoDelCheque: null,
      estado: baja.anulacion ? 'anulado' : 'vigente',
      anticipo: null,
      depositoDeEfectivoId: null,
      claseDeRecibo: 'cobro',
      grupoDePagoId: null,
      saldoAnteriorCentavos: null,
      saldoNuevoCentavos: null,
      rechazo: null,
    },
    clienteNombre: 'Cliente',
    registradoPor: 'Ana',
    aplicadoCentavos: 0,
    retenidoCentavos: 0,
    devueltoCentavos: 0,
    saldoAFavorCentavos: 0,
    rechazadoPor,
    ...baja,
  };
}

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

describe('reporte de cobros directos con anulados', () => {
  it('separa lo de períodos anteriores y solo su efectivo y cheques bajan el cuadre', () => {
    const vigente = { contabaAlHasta: true, anulacion: null };
    const reporte = armarReporteDeDirectos(RANGO, {
      filas: [
        fila({ fecha: '2026-01-31', medio: 'efectivo', montoCentavos: 100000 }),
        fila({ fecha: '2026-01-31', medio: 'transferencia', montoCentavos: 7000 }),
        fila({ fecha: '2026-02-05', medio: 'efectivo', montoCentavos: 2000 }),
        fila({ fecha: '2026-02-06', medio: 'efectivo', montoCentavos: 3000 }, vigente),
      ],
      devoluciones: [],
      origenes: new Map(),
      antes: { ...SIN_SALDO, porDepositarCentavos: 100000 },
      alFinal: { ...SIN_SALDO, porDepositarCentavos: 3000 },
    });
    expect(reporte.cuadre).toMatchObject({
      saldoAnterior: '1000.00',
      cobrado: '30.00',
      anuladoDeRecibosAnteriores: '1000.00',
      depositado: '0.00',
      valoresPorDepositar: '30.00',
    });
    expect(reporte.cobros.map(({ monto }) => monto)).toEqual(['20.00', '30.00']);
    expect(reporte.anuladosDePeriodosAnteriores.map(({ monto }) => monto)).toEqual(['1000.00', '70.00']);
    expect(reporte.anuladosDePeriodosAnteriores[0]!.anulacion).toEqual(ANULACION);
  });
});

describe('reporte de cobros directos con cheques rechazados', () => {
  const armar = (filas: CobroDirectoDelRango[], antes: number, alFinal: number) =>
    armarReporteDeDirectos(RANGO, {
      filas,
      devoluciones: [],
      origenes: new Map(),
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
    expect(reporte.cuadre).toMatchObject({ rechazadoDeRecibosAnteriores: '5.00', depositado: '0.00' });
  });
});
