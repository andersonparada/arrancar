import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, SaldoInicialDeFiniquito } from './tipos.js';

/**
 * Una relación anterior al sistema (§23.4.3, §26.7): un jornalero de la finca entró el 2023-03-01 y el sistema empezó el
 * 2025-07-01 (corte 2025-06-30). Los recibos son de julio a noviembre de 2025 (Q3,000 cada uno) y diciembre del 1 al 20.
 */
const RECIBOS = [
  ...['2025-07', '2025-08', '2025-09', '2025-10', '2025-11'].map((mes) => ({
    desde: `${mes}-01`,
    hasta: `${mes}-${mes.endsWith('09') || mes.endsWith('11') ? '30' : '31'}`,
    baseOrdinaria: 300_000,
    baseVacaciones: 300_000,
  })),
  { desde: '2025-12-01', hasta: '2025-12-20', baseOrdinaria: 200_000, baseVacaciones: 200_000 },
];

const SALDO: SaldoInicialDeFiniquito = {
  fechaDeCorte: '2025-06-30',
  diasDeVacacionesPendientes: '10.00',
  aguinaldoPagadoDelPeriodo: 100_000,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 50_000,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 2_100_000,
  ordinarioDesdeJul: 3_600_000,
  promedioDiarioDeVacaciones: 10_000,
};

function entrada(cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  return {
    fechaDeFin: '2025-12-20',
    antiguedadDesde: '2023-03-01',
    prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
    salarioMensualVigente: null,
    salariosPorFecha: [],
    historial: RECIBOS,
    pagos: [],
    goces: [],
    provisionado: { aguinaldo: 30_000, bono_14: 0, vacaciones: 20_000 },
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

const computoDe = (e: EntradaDeFiniquito, prestacion: string, periodo: string | null = null): ComputoDeFiniquito =>
  calcularFiniquito(e).computos.find(
    (c) => c.prestacion === prestacion && c.periodoDePrestacion === periodo,
  ) as ComputoDeFiniquito;

describe('finiquito de una relación anterior al corte, con saldo inicial', () => {
  const con = entrada({ saldoInicial: SALDO });

  it('el aguinaldo ya pagado del período del corte cuenta como pagado, y la base suma lo ordinario hasta el corte', () => {
    const periodo = computoDe(con, 'aguinaldo', '2024-12-01');
    expect(periodo.baseDeLaVentana).toBe(3_600_000);
    expect(periodo.calculado).toBe(300_000);
    expect(periodo.yaPagado).toBe(100_000);
    expect(periodo.monto).toBe(200_000);
    expect(periodo.parametros['saldoInicialAl']).toBe('2025-06-30');
    expect(periodo.parametros['pagadoPorSaldoInicial']).toBe(100_000);
  });

  it('lo pendiente del período anterior al del corte se liquida como período anterior, no solo se avisa', () => {
    const anterior = computoDe(con, 'aguinaldo', '2023-12-01');
    expect(anterior.monto).toBe(50_000);
    expect(anterior.parametros['pendienteDelSaldoInicial']).toBe(50_000);
    const codigos = calcularFiniquito(con).avisos.map(({ codigo }) => codigo);
    expect(codigos).not.toContain('periodo_anterior_sin_historial');
  });

  it('el Bono 14 del período del corte usa lo ordinario desde el 1 de julio del saldo', () => {
    expect(computoDe(con, 'bono_14', '2024-07-01').monto).toBe(300_000);
    expect(computoDe(con, 'bono_14', '2025-07-01').monto).toBe(141_667);
  });

  it('las vacaciones suman los días pendientes del saldo y la parte de la ventana anterior al corte sale del promedio diario', () => {
    const vacaciones = computoDe(con, 'vacaciones');
    expect(vacaciones.diasPendientesIniciales).toBe('10.00');
    expect(vacaciones.salarioUsado).toBe(9_982);
    expect(vacaciones.monto).toBe(220_846);
    expect(vacaciones.parametros['diasDelSaldoInicial']).toBe('10.00');
  });

  it('con saldo no sale el aviso de historial incompleto ni el de años anteriores por revisar', () => {
    const codigos = calcularFiniquito(con).avisos.map(({ codigo }) => codigo);
    expect(codigos).not.toContain('sin_historial_completo');
    expect(codigos).not.toContain('vacaciones_de_anios_anteriores_por_revisar');
  });

  it('lo provisionado que entra a la entrada (con el saldo sumado por el lector) llega al cómputo', () => {
    expect(computoDe(con, 'vacaciones').provisionado).toBe(20_000);
    expect(computoDe(con, 'aguinaldo', '2025-12-01').provisionado).toBe(30_000);
  });

  it('los goces posteriores al corte se descuentan de los días pendientes del saldo', () => {
    const conGoce = entrada({
      saldoInicial: SALDO,
      goces: [{ hasta: '2025-09-30', dias: '4.00' }],
    });
    expect(computoDe(conGoce, 'vacaciones').diasPendientesIniciales).toBe('6.00');
  });
});

describe('finiquito de una relación anterior al corte, sin saldo inicial', () => {
  const sin = entrada();

  it('avisa que no hay historial completo y no inventa lo anterior al corte', () => {
    const { avisos, computos } = calcularFiniquito(sin);
    const codigos = avisos.map(({ codigo }) => codigo);
    expect(codigos).toContain('sin_historial_completo');
    expect(codigos).toContain('periodo_anterior_sin_historial');
    expect(computos.find((c) => c.periodoDePrestacion === '2023-12-01')).toBeUndefined();
    expect(computoDe(sin, 'vacaciones').diasPendientesIniciales).toBe('0.00');
  });

  it('el saldo de otra relación (con recibos desde la antigüedad) no se usa', () => {
    const completo = entrada({
      saldoInicial: SALDO,
      antiguedadDesde: '2025-07-01',
    });
    expect(calcularFiniquito(completo).avisos.map(({ codigo }) => codigo)).not.toContain('sin_historial_completo');
    expect(computoDe(completo, 'vacaciones').parametros['saldoInicialAl']).toBeUndefined();
  });
});
