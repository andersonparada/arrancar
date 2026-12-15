import { describe, expect, it } from 'vitest';
import { sumarDias, ultimoDiaDelMes } from '../../periodos-de-planilla.js';
import { calcularFiniquito } from './finiquito.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

const CONFIGURACION = {
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  diasPorMes: 30,
  vacacionesConMinimoDeDias: false,
  mesesDelPromedioDeVacaciones: 12,
} as const;

const CIFRAS = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  vacacionesDiasMinimos: '150.0000',
  periodosAnterioresMaximos: '2.0000',
};

const SIN_PROVISION = { aguinaldo: 0, bono_14: 0, vacaciones: 0 };

/** Caso 1 (§23.4.8): un jornalero de temporada, 19 semanas de lunes a domingo con Q840 cada una. */
function entradaDelJornalero(cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  const historial: ReciboHistorico[] = Array.from({ length: 19 }, (_, i) => {
    const desde = sumarDias('2026-02-02', i * 7);
    return { desde, hasta: sumarDias(desde, 6), baseOrdinaria: 84_000, baseVacaciones: 84_000 };
  });
  return {
    fechaDeFin: '2026-06-14',
    antiguedadDesde: '2026-02-02',
    prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
    salarioMensualVigente: null,
    salariosPorFecha: [],
    historial,
    pagos: [],
    goces: [],
    provisionado: SIN_PROVISION,
    configuracion: { ...CONFIGURACION, mesesDelPromedioDeVacaciones: 3 },
    cifras: CIFRAS,
    ...cambios,
  };
}

/** Caso 2 (§23.7.6): una secretaria con Q4,200 mensuales que renuncia el 2026-01-15; un recibo por mes desde marzo de 2025. */
function entradaDeLaSecretaria(cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  const meses = [
    '2025-03',
    '2025-04',
    '2025-05',
    '2025-06',
    '2025-07',
    '2025-08',
    '2025-09',
    '2025-10',
    '2025-11',
    '2025-12',
  ];
  const completos = meses.map((mes) => ({
    desde: `${mes}-01`,
    hasta: ultimoDiaDelMes(`${mes}-01`),
    baseOrdinaria: 420_000,
    baseVacaciones: 420_000,
  }));
  const enero = { desde: '2026-01-01', hasta: '2026-01-15', baseOrdinaria: 210_000, baseVacaciones: 210_000 };
  return {
    fechaDeFin: '2026-01-15',
    antiguedadDesde: '2025-03-01',
    prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
    salarioMensualVigente: 420_000,
    salariosPorFecha: [],
    historial: [...completos, enero],
    pagos: [
      { prestacion: 'aguinaldo', periodo: '2024-12-01', monto: 158_219 },
      { prestacion: 'bono_14', periodo: '2024-07-01', monto: 140_384 },
    ],
    goces: [{ hasta: '2025-12-31', dias: '5.00' }],
    provisionado: SIN_PROVISION,
    configuracion: CONFIGURACION,
    cifras: CIFRAS,
    ...cambios,
  };
}

const montoDe = (entrada: EntradaDeFiniquito, prestacion: string, periodo: string | null = null): number | undefined =>
  calcularFiniquito(entrada).computos.find((c) => c.prestacion === prestacion && c.periodoDePrestacion === periodo)
    ?.monto;

describe('finiquito: caso 1, jornalero de temporada', () => {
  it('paga aguinaldo y Bono 14 como Σ ÷ 12 y vacaciones con el diario de los últimos 3 meses', () => {
    const entrada = entradaDelJornalero();
    expect(montoDe(entrada, 'aguinaldo', '2025-12-01')).toBe(133_000);
    expect(montoDe(entrada, 'bono_14', '2025-07-01')).toBe(133_000);
    expect(montoDe(entrada, 'vacaciones')).toBe(65_589);
  });

  it('no incluye períodos anteriores a la antigüedad ni avisa de historial faltante', () => {
    const { computos, avisos } = calcularFiniquito(entradaDelJornalero());
    expect(computos).toHaveLength(3);
    expect(avisos).toEqual([]);
  });

  it('con divisor 360 las vacaciones coinciden con la provisión de 15/360', () => {
    const entrada = entradaDelJornalero({
      configuracion: { ...CONFIGURACION, mesesDelPromedioDeVacaciones: 3, divisorAnual: 360 },
    });
    expect(montoDe(entrada, 'vacaciones')).toBe(66_500);
  });

  it('con la regla de los 150 días (instalación) no hay vacaciones y avisa', () => {
    const entrada = entradaDelJornalero({
      configuracion: { ...CONFIGURACION, mesesDelPromedioDeVacaciones: 3, vacacionesConMinimoDeDias: true },
    });
    const { computos, avisos } = calcularFiniquito(entrada);
    expect(computos.find(({ prestacion }) => prestacion === 'vacaciones')?.monto).toBe(0);
    expect(avisos.map(({ codigo }) => codigo)).toContain('vacaciones_bajo_minimo_de_dias');
  });

  it('solo calcula las prestaciones que la empresa incluye', () => {
    const entrada = entradaDelJornalero({ prestaciones: ['vacaciones'] });
    expect(calcularFiniquito(entrada).computos.map(({ prestacion }) => prestacion)).toEqual(['vacaciones']);
  });

  it('un recibo que cruza el 1 de diciembre entra prorrateado por días calendario en cada período', () => {
    const entrada = entradaDelJornalero({
      fechaDeFin: '2025-12-10',
      antiguedadDesde: '2025-11-27',
      historial: [{ desde: '2025-11-27', hasta: '2025-12-03', baseOrdinaria: 70_000, baseVacaciones: 70_000 }],
      prestaciones: ['aguinaldo'],
    });
    expect(montoDe(entrada, 'aguinaldo', '2025-12-01')).toBe(2_500);
    expect(montoDe(entrada, 'aguinaldo', '2024-12-01')).toBe(3_333);
  });

  it('avisa si la relación empezó antes del primer recibo del sistema', () => {
    const entrada = entradaDelJornalero({ antiguedadDesde: '2025-12-01' });
    expect(calcularFiniquito(entrada).avisos.map(({ codigo }) => codigo)).toContain('sin_historial_completo');
  });
});

describe('finiquito: caso 2, secretaria con sueldo fijo', () => {
  it('suma el aguinaldo del período anterior pendiente y llega a Q5,548.22', () => {
    const entrada = entradaDeLaSecretaria();
    expect(montoDe(entrada, 'aguinaldo', '2025-12-01')).toBe(52_932);
    expect(montoDe(entrada, 'aguinaldo', '2024-12-01')).toBe(158_219);
    expect(montoDe(entrada, 'bono_14', '2025-07-01')).toBe(228_986);
    expect(montoDe(entrada, 'bono_14', '2024-07-01')).toBe(0);
    expect(montoDe(entrada, 'vacaciones')).toBe(114_685);
    const total = calcularFiniquito(entrada).computos.reduce((suma, { monto }) => suma + monto, 0);
    expect(total).toBe(554_822);
  });

  it('el aguinaldo pagado de otro período no se descuenta', () => {
    const entrada = entradaDeLaSecretaria({ pagos: [] });
    expect(montoDe(entrada, 'aguinaldo', '2025-12-01')).toBe(52_932);
    expect(montoDe(entrada, 'aguinaldo', '2024-12-01')).toBe(316_438);
  });

  it('un aumento reciente gana: se paga con el salario vigente y se guarda el promedio como alternativo', () => {
    const { computos } = calcularFiniquito(entradaDeLaSecretaria({ salarioMensualVigente: 600_000 }));
    const computo = computos.find((c) => c.prestacion === 'aguinaldo' && c.periodoDePrestacion === '2025-12-01');
    expect(computo?.metodo).toBe('salario_vigente');
    expect(computo?.salarioAlternativo).toBe(52_500);
  });

  it('una rebaja reciente no paga menos de lo ganado: gana el promedio', () => {
    const { computos } = calcularFiniquito(entradaDeLaSecretaria({ salarioMensualVigente: 300_000 }));
    const computo = computos.find((c) => c.prestacion === 'aguinaldo' && c.periodoDePrestacion === '2025-12-01');
    expect(computo?.metodo).toBe('promedio');
    expect(computo?.monto).toBe(52_500);
  });

  it('con promedio para todos el sueldo fijo también se paga como Σ ÷ 12', () => {
    const entrada = entradaDeLaSecretaria({
      configuracion: { ...CONFIGURACION, baseDeAguinaldoYBono14: 'promedio_para_todos' },
    });
    expect(montoDe(entrada, 'aguinaldo', '2025-12-01')).toBe(52_500);
  });

  it('con divisor 360 usa días calendario, nunca de mes comercial', () => {
    const entrada = entradaDeLaSecretaria({ configuracion: { ...CONFIGURACION, divisorAnual: 360 } });
    expect(montoDe(entrada, 'aguinaldo', '2025-12-01')).toBe(53_667);
    expect(montoDe(entrada, 'bono_14', '2025-07-01')).toBe(232_167);
    expect(montoDe(entrada, 'vacaciones')).toBe(117_250);
  });

  it('las vacaciones no redondean los días de derecho (Q1,146.85 y no Q1,146.60)', () => {
    const { computos } = calcularFiniquito(entradaDeLaSecretaria());
    const vacaciones = computos.find(({ prestacion }) => prestacion === 'vacaciones');
    expect(vacaciones?.diasDeDerecho).toBe('13.19');
    expect(vacaciones?.monto).toBe(114_685);
  });
});
