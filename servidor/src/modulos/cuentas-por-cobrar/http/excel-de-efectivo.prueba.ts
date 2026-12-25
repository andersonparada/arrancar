import { describe, expect, it } from 'vitest';
import { armarReporteDeDirectos } from '../aplicacion/apoyo/cobros/armar-reporte-de-directos.js';
import { BASE, fila, RANGO, SIN_SALDO } from '../aplicacion/apoyo/cobros/reporte-de-directos.soporte.js';
import { hojaDeDirectos } from './excel-de-efectivo.js';

const SIN_REVISION = {
  ventasAnuladas: [],
  noSeCobro: [],
  registradoDespuesDelCorte: [],
  faltantesPorPersona: [],
  salidaAlDepositar: { salio: '0.00', depositado: '0.00', faltante: '0.00', sobrante: '0.00' },
};

const SIN_CONTROL = {
  salidas: [],
  porComprobar: [],
  salidasPorDestino: [],
  conteos: [],
  ajustes: [],
  anotadoDespuesDeUnAjuste: [],
};

describe('Excel de «Cobrado sin caja ni banco»', () => {
  it('con ventas de contado, «Valores por depositar» es el saldo único y el cuadre es solo de recibos', () => {
    const saldo = { efectivo: '590.00', cheques: '1400.00' };
    const hoja = hojaDeDirectos({
      ...armarReporteDeDirectos(RANGO, { ...BASE, filas: [], alFinal: { ...SIN_SALDO, porDepositarCentavos: 140000 } }),
      valoresPorDepositar: '1990.00',
      dineroGuardado: { saldoAnterior: saldo, movimientos: [], saldoFinal: saldo },
      depositosPorRevisar: [],
      revision: SIN_REVISION,
      ...SIN_CONTROL,
    });

    expect(hoja.notas).toContain('Valores por depositar: 1990.00 (efectivo 590.00, cheques 1400.00)');
    expect(hoja.notas).toContain('Cuadre de los recibos:');
    expect(hoja.notas).toContain('Recibos por depositar: 1400.00');
    expect(hoja.notas).not.toContain('Valores por depositar: 1400.00');
  });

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
      ...SIN_CONTROL,
      revision: {
        ventasAnuladas: [],
        noSeCobro: [],
        registradoDespuesDelCorte: [],
        faltantesPorPersona: [{ persona: 'Ana', cantidad: 1, total: '5.00' }],
        salidaAlDepositar: { salio: '1100.00', depositado: '1095.00', faltante: '5.00', sobrante: '0.00' },
      },
    });
    const faltantes = hoja.hojasAdicionales!.find(({ nombre }) => nombre === 'Faltantes por persona')!;
    expect(faltantes.filas).toEqual([{ persona: 'Ana', cantidad: 1, total: '5.00' }]);
    expect(hoja.notas).toContain(
      'Al depositar salió Q 1100.00: depositado Q 1095.00, faltante Q 5.00, sobrante Q 0.00',
    );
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

  it('las salidas dicen su estado, y «Notas» por qué los totales no son la suma de la hoja', () => {
    const saldos = { efectivo: '0.00', cheques: '0.00' };
    const salida = (fecha: string, fechaDeAnulacion: string | null) => ({
      ...{ fecha, numero: fecha, destino: 'dueno' as const, monto: '10.00', entregadoA: 'Ana', concepto: null },
      ...{ tipoDeComprobante: null, numeroDeComprobante: null, banco: null, cuenta: null, boleta: null },
      ...{ motivo: 'x', registradaPor: 'Ana', fechaDeAnulacion, motivoDeAnulacion: null },
    });
    const hoja = hojaDeDirectos({
      ...armarReporteDeDirectos(RANGO, { ...BASE, filas: [] }),
      dineroGuardado: { saldoAnterior: saldos, movimientos: [], saldoFinal: saldos },
      depositosPorRevisar: [],
      revision: SIN_REVISION,
      ...SIN_CONTROL,
      salidas: [
        salida('2026-01-20', RANGO.desde),
        salida(RANGO.desde, RANGO.desde),
        salida(RANGO.desde, '2099-01-01'),
        salida(RANGO.hasta, null),
      ],
    });
    const salidas = hoja.hojasAdicionales!.find(({ nombre }) => nombre === 'Salidas')!.filas;
    expect(salidas.map((fila) => (fila as { estado: string }).estado)).toEqual([
      ...['Anulada, de antes del período', 'Anulada', 'Vigente', 'Vigente'],
    ]);
    expect(hoja.notas).toContainEqual(expect.stringContaining('No resta las salidas de meses anteriores'));
  });

  it('las salidas, los conteos y lo anotado después de un ajuste salen con nombres que se leen', () => {
    const saldos = { efectivo: '0.00', cheques: '0.00' };
    const hoja = hojaDeDirectos({
      ...armarReporteDeDirectos(RANGO, { ...BASE, filas: [] }),
      dineroGuardado: {
        saldoAnterior: saldos,
        movimientos: [{ concepto: 'venta_anulada', medio: 'efectivo', monto: '-5.00' }],
        saldoFinal: saldos,
      },
      depositosPorRevisar: [],
      revision: SIN_REVISION,
      ...SIN_CONTROL,
      anotadoDespuesDeUnAjuste: [
        {
          ...{ fecha: '2026-02-01', tipo: 'deposito_anulado', documento: 'B-1', monto: '100.00' },
          ...{ fechaDelAjuste: '2026-02-03', tipoDeAjuste: 'saldo_inicial' },
        },
      ],
    });
    const deLaHoja = (buscada: string) => hoja.hojasAdicionales!.find(({ nombre }) => nombre === buscada)!.filas;
    expect(deLaHoja('Dinero guardado')).toContainEqual({
      ...{ concepto: 'Venta de contado anulada', medio: 'Efectivo', monto: '-5.00' },
    });
    expect(deLaHoja('Anotado después de un ajuste')).toMatchObject([
      { tipo: 'Depósito anulado', tipoDeAjuste: 'Saldo inicial' },
    ]);
  });
});
