import { describe, expect, it } from 'vitest';
import { armarReporteDeDirectos } from './armar-reporte-de-directos.js';
import {
  ANULACION,
  BASE,
  fila,
  RANGO,
  SIN_DIFERENCIAS,
  SIN_MOVIMIENTOS,
  SIN_SALDO,
} from './reporte-de-directos.soporte.js';

const origenDe = (aplicadoCentavos: { formal: number; control: number }, claseDelRecibo: 'formal' | 'control') => ({
  vendedores: ['Ana'],
  clases: [claseDelRecibo],
  aplicadoCentavos,
  claseDelRecibo,
});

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
      autorizacion: null,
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

  it('resta lo devuelto del contado y devuelve lo de una devolución anulada en el período', () => {
    const devuelta = (fecha: string, montoCentavos: number, fechaDeAnulacion: string | null = null) => ({
      ...{ fecha, montoCentavos, fechaDeAnulacion, clase: 'control' as const },
    });
    const reporte = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [],
      devueltoDelContado: [devuelta('2026-02-04', 900), devuelta('2026-01-20', 400, '2026-02-10')],
    });
    expect(reporte.contadoSinCaja).toMatchObject({ devuelto: '5.00', neto: '-5.00' });
    expect(reporte.totalesPorClase.control.contadoSinCaja).toBe('-5.00');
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
      delDueno: false,
      hojaArchivada: false,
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
      delDueno: false,
      hojaArchivada: false,
      fechaDeAnulacion: null,
      recibioLaDevolucion: null,
      referenciaDeDevolucion: null,
      autorizacion: null,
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

  it('suma aparte lo que quien cobró se autorizó a sí mismo, con recibo y de contado', () => {
    const propia = { autorizadoPor: 'Ana', autoaprobada: true };
    const cobro = (montoCentavos: number, autorizacion: typeof propia | null) => ({
      ...fila({ fecha: '2026-02-05', medio: 'efectivo', montoCentavos }, { contabaAlHasta: true, anulacion: null }),
      autorizacion,
    });
    const contado = {
      ...{ fecha: '2026-02-06', numero: 'CV-1', cliente: 'Beto', vendedor: 'Ana', medio: 'Efectivo' },
      ...{ clase: 'control' as const, montoCentavos: 700, fechaDeAnulacion: null },
      ...{ recibioLaDevolucion: null, referenciaDeDevolucion: null, autorizacion: propia },
    };
    const filas = [cobro(1000, propia), cobro(2000, { ...propia, autoaprobada: false }), cobro(4000, null)];
    const reporte = armarReporteDeDirectos(RANGO, { ...BASE, filas, contado: [contado] });
    expect(reporte.control.cobrosAutoaprobados).toEqual({ cantidad: 2, total: '17.00' });
  });
});
