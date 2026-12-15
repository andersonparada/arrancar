import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import type { EntradaDeFiniquito } from './tipos.js';

/** Sueldo fijo de Q3,000 que entró el 2024-03-01 y termina el 2025-07-31 (julio tiene 31 días), sin recibos. */
const entrada = (diasPorMes: number | null): EntradaDeFiniquito => ({
  fechaDeFin: '2025-07-31',
  antiguedadDesde: '2024-03-01',
  prestaciones: ['vacaciones'],
  salarioMensualVigente: 300_000,
  salariosPorFecha: [],
  historial: [],
  pagos: [],
  goces: [],
  provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
  configuracion: {
    baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
    periodoAnterior: 'ventana_o_historial',
    divisorAnual: 365,
    diasPorMes,
    vacacionesConMinimoDeDias: false,
    mesesDelPromedioDeVacaciones: 12,
  },
  cifras: {
    aguinaldoPct: '100.0000',
    bono14Pct: '100.0000',
    vacacionesDiasPorAnio: '15.0000',
    vacacionesDiasMinimos: '150.0000',
    periodosAnterioresMaximos: '2.0000',
  },
});

const diarioDe = (diasPorMes: number | null) =>
  calcularFiniquito(entrada(diasPorMes)).computos.find(({ prestacion }) => prestacion === 'vacaciones')!.salarioUsado;

describe('finiquito: el diario de las vacaciones del sueldo fijo sigue planilla.calculo.dias_por_mes', () => {
  it('con 30 divide el sueldo mensual entre 30', () => {
    expect(diarioDe(30)).toBe(10_000);
  });

  it('con días reales divide entre los del mes de la fecha de fin', () => {
    expect(diarioDe(null)).toBe(Math.round(300_000 / 31));
  });
});
