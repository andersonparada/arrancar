import { describe, expect, it } from 'vitest';
import type { CobroDirectoDelRango } from '../../puertos/puertos-del-efectivo-directo.js';
import { armarReporteDeDirectos } from './armar-reporte-de-directos.js';

const RANGO = { desde: '2026-02-01', hasta: '2026-02-28' };
const SIN_SALDO = { porDepositarCentavos: 0, devueltoEnEfectivoCentavos: 0, sinReciboCentavos: 0 };
const ANULACION = {
  fecha: '2026-02-02',
  motivo: 'Error',
  anuladoPor: 'Ana',
  autorizadoPor: 'Berta',
  sinOtraPersona: false,
};
const SIN_MOVIMIENTOS = {
  depositadoCentavos: 0,
  depositosAnterioresAnuladosCentavos: 0,
  devueltoCentavos: 0,
  devolucionesAnterioresAnuladasCentavos: 0,
};
const SIN_DIFERENCIAS = { faltantes: { cantidad: 0, centavos: 0 }, sobrantes: { cantidad: 0, centavos: 0 } };
const BASE = {
  devoluciones: [],
  origenes: new Map(),
  antes: SIN_SALDO,
  alFinal: SIN_SALDO,
  movimientos: SIN_MOVIMIENTOS,
  contado: [],
  diferencias: SIN_DIFERENCIAS,
  parcial: false,
};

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

const origenDe = (aplicadoCentavos: { formal: number; control: number }, claseDelRecibo: 'formal' | 'control') => ({
  vendedores: ['Ana'],
  clases: [claseDelRecibo],
  aplicadoCentavos,
  claseDelRecibo,
});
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
      ...BASE,
      filas: [
        fila({ fecha: '2026-01-31', medio: 'efectivo', montoCentavos: 100000 }),
        fila({ fecha: '2026-01-31', medio: 'transferencia', montoCentavos: 7000 }),
        fila({ fecha: '2026-02-05', medio: 'efectivo', montoCentavos: 2000 }),
        fila({ fecha: '2026-02-06', medio: 'efectivo', montoCentavos: 3000 }, vigente),
      ],
      antes: { ...SIN_SALDO, porDepositarCentavos: 100000 },
      alFinal: { ...SIN_SALDO, porDepositarCentavos: 3000 },
    });
    expect(reporte.cuadre).toMatchObject({
      saldoAnterior: '1000.00',
      cobrado: '30.00',
      anuladoDeRecibosAnteriores: '1000.00',
      depositado: '0.00',
      diferenciaPorRevisar: '0.00',
      valoresPorDepositar: '30.00',
    });
    expect(reporte.cobros.map(({ monto }) => monto)).toEqual(['20.00', '30.00']);
    expect(reporte.anuladosDePeriodosAnteriores.map(({ monto }) => monto)).toEqual(['1000.00', '70.00']);
    expect(reporte.anuladosDePeriodosAnteriores[0]!.anulacion).toEqual(ANULACION);
  });
});

describe('cuadre, contado sin caja y control (VCJ-7)', () => {
  it('toma lo depositado de los depósitos y dice la diferencia que no cierra', () => {
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [],
      antes: { ...SIN_SALDO, porDepositarCentavos: 50000 },
      alFinal: { ...SIN_SALDO, porDepositarCentavos: 10000 },
      movimientos: { ...SIN_MOVIMIENTOS, depositadoCentavos: 30000 },
    });
    expect(reporte.cuadre).toMatchObject({ depositado: '300.00', diferenciaPorRevisar: '-100.00' });
    expect(reporte.avisos).toEqual([expect.stringContaining('no cierra')]);
  });

  it('el depósito anterior anulado va aparte y no deja lo depositado en negativo', () => {
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [],
      alFinal: { ...SIN_SALDO, porDepositarCentavos: 20000 },
      movimientos: { ...SIN_MOVIMIENTOS, depositosAnterioresAnuladosCentavos: 20000 },
    });
    expect(reporte.cuadre).toMatchObject({
      depositado: '0.00',
      depositosAnterioresAnulados: '200.00',
      diferenciaPorRevisar: '0.00',
    });
  });

  it('una venta de contado cuenta el día del dinero y lo anulado en el período resta, aunque sea de antes', () => {
    const venta = (fecha: string, montoCentavos: number, fechaDeAnulacion: string | null = null) => ({
      fecha,
      numero: 'CV-000001',
      cliente: 'Cliente de mostrador',
      vendedor: 'Ana',
      medio: 'Efectivo',
      clase: 'control' as const,
      montoCentavos,
      fechaDeAnulacion,
      recibioLaDevolucion: null,
      referenciaDeDevolucion: null,
    });
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [],
      parcial: true,
      contado: [
        venta('2026-01-30', 5000, '2026-02-03'),
        venta('2026-02-04', 2000),
        venta('2026-02-05', 700, '2026-03-02'),
      ],
    });
    expect(reporte.contadoSinCaja).toMatchObject({ total: '27.00', anulado: '50.00', neto: '-23.00', parcial: true });
    expect(reporte.avisos).toEqual([expect.stringContaining('PARCIAL')]);
  });

  it('cuenta aparte lo autoaprobado, lo anulado a solas y los faltantes al depositar', () => {
    const linea = {
      devolucionId: 'devolucion',
      fecha: '2026-02-03',
      numero: 1,
      anioDeNumero: 2026,
      clienteNombre: 'Cliente',
      cobroId: null,
      recibo: 'RC-1',
      fechaDelRecibo: '2026-02-01',
      clases: [],
      medio: 'efectivo' as const,
      referencia: null,
      montoCentavos: 1000,
      motivo: 'Pagó de más',
      recibidoPor: 'El cliente',
      cobradoPor: null,
      registradoPor: 'Ana',
      autorizadoPor: 'Ana',
      autoaprobada: true,
      autorizador: null,
      fechaDeAnulacion: null,
    };
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      devoluciones: [linea, { ...linea, montoCentavos: 500 }],
      filas: [
        fila(
          { fecha: '2026-02-01', medio: 'efectivo', montoCentavos: 900 },
          { contabaAlHasta: false, anulacion: { ...ANULACION, sinOtraPersona: true } },
        ),
      ],
      diferencias: { ...SIN_DIFERENCIAS, faltantes: { cantidad: 1, centavos: 250 } },
    });
    expect(reporte.control).toMatchObject({
      devolucionesAutoaprobadas: { cantidad: 1, total: '15.00' },
      recibosAnuladosSinOtraPersona: { cantidad: 1, total: '9.00' },
      faltantesAlDepositar: { cantidad: 1, total: '2.50' },
    });
  });

  it('separa formal y control en lo cobrado y en el contado sin caja', () => {
    const vigente = { contabaAlHasta: true, anulacion: null };
    const cobro = fila({ fecha: '2026-02-05', medio: 'efectivo', montoCentavos: 2000 }, vigente);
    const venta = {
      fecha: '2026-02-04',
      numero: 'CV-000001',
      cliente: 'Cliente',
      vendedor: 'Ana',
      medio: 'Efectivo',
      clase: 'formal' as const,
      montoCentavos: 500,
      fechaDeAnulacion: null,
      recibioLaDevolucion: null,
      referenciaDeDevolucion: null,
    };
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [cobro],
      origenes: new Map([[cobro.cobro.id, origenDe({ formal: 0, control: 2000 }, 'control')]]),
      contado: [venta],
    });
    expect(reporte.totalesPorClase).toEqual({
      formal: { cobros: '0.00', contadoSinCaja: '5.00' },
      control: { cobros: '20.00', contadoSinCaja: '0.00' },
    });
  });

  it('un recibo que abonó las dos clases se reparte y no se cuenta dos veces', () => {
    const vigente = { contabaAlHasta: true, anulacion: null };
    const cobro = fila({ fecha: '2026-02-05', medio: 'efectivo', montoCentavos: 45000 }, vigente);
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [cobro],
      // Q300.00 a una factura, Q100.00 cruzados con una venta de control y Q50.00 sin aplicar en un recibo formal.
      origenes: new Map([[cobro.cobro.id, origenDe({ formal: 30000, control: 10000 }, 'formal')]]),
    });
    expect(reporte.totalesPorClase).toEqual({
      formal: { cobros: '350.00', contadoSinCaja: '0.00' },
      control: { cobros: '100.00', contadoSinCaja: '0.00' },
    });
  });
});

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
