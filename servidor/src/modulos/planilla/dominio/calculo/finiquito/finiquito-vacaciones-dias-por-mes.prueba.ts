import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import type { EntradaDeFiniquito } from './tipos.js';

/** Sueldo fijo de Q3,000 que entró el 2024-03-01 y termina en `fechaDeFin`, con tres meses de recibos completos. */
const entrada = (fechaDeFin: string, mesesDelPromedio = 12): EntradaDeFiniquito => ({
  fechaDeFin,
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
    vacacionesConMinimoDeDias: false,
    mesesDelPromedioDeVacaciones: mesesDelPromedio,
  },
  cifras: {
    aguinaldoPct: '100.0000',
    bono14Pct: '100.0000',
    vacacionesDiasPorAnio: '15.0000',
    vacacionesDiasMinimos: '150.0000',
    periodosAnterioresMaximos: '2.0000',
  },
});

const vacaciones = (entradaDeFiniquito: EntradaDeFiniquito) =>
  calcularFiniquito(entradaDeFiniquito).computos.find(({ prestacion }) => prestacion === 'vacaciones')!;

describe('finiquito: el diario de las vacaciones siempre divide el sueldo entre 30 (§26.6)', () => {
  it('bajas el 28 de febrero, el 31 de marzo y el 30 de abril con el mismo sueldo dan el mismo diario', () => {
    const diarios = ['2025-02-28', '2025-03-31', '2025-04-30'].map((fin) => vacaciones(entrada(fin)).salarioUsado);
    expect(diarios).toEqual([10_000, 10_000, 10_000]);
  });

  it('una ventana de 3 meses con sueldo constante da exactamente sueldo ÷ 30 por el promedio', () => {
    const base = entrada('2025-07-31', 3);
    const historial = ['2025-05', '2025-06', '2025-07'].map((mes) => ({
      desde: `${mes}-01`,
      hasta: `${mes}-${mes === '2025-06' ? '30' : '31'}`,
      baseOrdinaria: 300_000,
      baseVacaciones: 300_000,
    }));
    const computo = vacaciones({ ...base, historial, salarioMensualVigente: null });
    expect(computo.salarioUsado).toBe(10_000);
    expect(computo.metodo).toBe('promedio');
  });
});
