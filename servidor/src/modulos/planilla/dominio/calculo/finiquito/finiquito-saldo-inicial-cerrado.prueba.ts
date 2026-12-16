import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, PagoDePrestacion, SaldoInicialDeFiniquito } from './tipos.js';

/**
 * Los períodos cerrados al corte (§26.7, respuesta del representante del 2026-12-15): lo declarado en el saldo es lo que
 * se debía al corte; solo se le resta lo que el sistema pagó **después** del corte, y nunca se calcula con base × porcentaje.
 */
const SALDO: SaldoInicialDeFiniquito = {
  fechaDeCorte: '2024-12-31',
  diasDeVacacionesPendientes: '0.00',
  aguinaldoPagadoDelPeriodo: 0,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 150_000,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 0,
  ordinarioDesdeJul: 0,
  promedioDiarioDeVacaciones: 0,
};

const RECIBOS = [
  { desde: '2025-01-01', hasta: '2025-01-31', baseOrdinaria: 600_000, baseVacaciones: 600_000 },
  { desde: '2025-02-01', hasta: '2025-02-28', baseOrdinaria: 600_000, baseVacaciones: 600_000 },
  { desde: '2025-03-01', hasta: '2025-03-15', baseOrdinaria: 300_000, baseVacaciones: 300_000 },
];

function entrada(cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  return {
    fechaDeFin: '2025-03-15',
    antiguedadDesde: '2023-03-01',
    prestaciones: ['aguinaldo', 'bono_14'],
    salarioMensualVigente: 600_000,
    salariosPorFecha: [{ desde: '2023-03-01', salarioMensual: 600_000 }],
    historial: RECIBOS,
    pagos: [],
    goces: [],
    saldoInicial: SALDO,
    provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
    configuracion: {
      baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
      periodoAnterior: 'ventana_o_historial',
      divisorAnual: 365,
      mesesDelPromedioDeVacaciones: 12,
    },
    cifras: {
      aguinaldoPct: '100.0000',
      bono14Pct: '100.0000',
      vacacionesDiasPorAnio: '15.0000',
      periodosAnterioresMaximos: '2.0000',
    },
    ...cambios,
  };
}

const pago = (monto: number, hasta: string): PagoDePrestacion => ({
  prestacion: 'aguinaldo',
  periodo: '2023-12-01',
  monto,
  hasta,
});

const anterior = (e: EntradaDeFiniquito, prestacion = 'aguinaldo', periodo = '2023-12-01') =>
  calcularFiniquito(e).computos.find(
    (c) => c.prestacion === prestacion && c.periodoDePrestacion === periodo,
  ) as ComputoDeFiniquito;

describe('lo pendiente declarado de un período cerrado al corte', () => {
  it('sin pagos posteriores, se paga lo pendiente al corte', () => {
    const computo = anterior(entrada());
    expect([computo.calculado, computo.yaPagado, computo.monto]).toEqual([150_000, 0, 150_000]);
  });

  it('un pago posterior al corte por el total deja el monto en cero: no se paga dos veces', () => {
    const computo = anterior(entrada({ pagos: [pago(150_000, '2025-01-31')] }));
    expect([computo.calculado, computo.yaPagado, computo.monto]).toEqual([150_000, 150_000, 0]);
  });

  it('un pago parcial posterior al corte baja el monto a la diferencia', () => {
    const computo = anterior(entrada({ pagos: [pago(100_000, '2025-01-31')] }));
    expect([computo.calculado, computo.yaPagado, computo.monto]).toEqual([150_000, 100_000, 50_000]);
  });

  it('un pago mayor que lo pendiente deja el monto en cero y avisa la diferencia, sin descontarla', () => {
    const resultado = calcularFiniquito(entrada({ pagos: [pago(180_000, '2025-01-31')] }));
    const aviso = resultado.avisos.find(({ codigo }) => codigo === 'pago_mayor_que_el_pendiente_del_saldo');
    expect(aviso?.detalle).toBe('aguinaldo 2023-12-01 300.00');
    expect(resultado.computos.find((c) => c.periodoDePrestacion === '2023-12-01')?.monto).toBe(0);
  });

  it('un pago de la fecha del corte o anterior no se resta: el saldo ya lo descontó', () => {
    const computo = anterior(entrada({ pagos: [pago(150_000, '2024-12-31'), pago(150_000, '2024-11-30')] }));
    expect([computo.yaPagado, computo.monto]).toEqual([0, 150_000]);
  });

  it('un pago de otro período no abona a este', () => {
    const otro: PagoDePrestacion = { ...pago(150_000, '2025-01-31'), periodo: '2024-12-01' };
    expect(anterior(entrada({ pagos: [otro] })).monto).toBe(150_000);
  });
});

describe('un período cerrado al corte con pendiente declarado en cero', () => {
  const SALDADO: SaldoInicialDeFiniquito = {
    ...SALDO,
    fechaDeCorte: '2025-06-30',
    aguinaldoPendientePeriodoAnterior: 0,
    bono14PendientePeriodoAnterior: 0,
  };
  const saldado = entrada({ fechaDeFin: '2025-10-15', saldoInicial: SALDADO, historial: [] });

  it('con sueldo fijo no se calcula base × porcentaje: el aguinaldo y el Bono 14 de 2023 dan cero, con constancia', () => {
    const aguinaldo = anterior(saldado, 'aguinaldo', '2023-12-01');
    const bono = anterior(saldado, 'bono_14', '2023-07-01');
    for (const computo of [aguinaldo, bono]) {
      expect([computo.calculado, computo.yaPagado, computo.monto]).toEqual([0, 0, 0]);
      expect(computo.parametros['saldoInicialAl']).toBe('2025-06-30');
      expect(computo.parametros['pendienteDelSaldoInicial']).toBe(0);
      expect(computo.parametros['cerradoAlCorte']).toBe(true);
    }
  });

  it('no avisa por los períodos cerrados (ni falta de historial ni de pago registrado)', () => {
    const { avisos } = calcularFiniquito(saldado);
    const de2023 = avisos.filter(({ detalle }) => detalle?.includes('2023-') === true);
    expect(de2023).toEqual([]);
    expect(avisos.map(({ codigo }) => codigo)).not.toContain('pago_mayor_que_el_pendiente_del_saldo');
  });
});
