import { describe, expect, it } from 'vitest';
import { ultimoDiaDelMes } from '../../periodos-de-planilla.js';
import { calcularFiniquito } from './finiquito.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

const CIFRAS = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  vacacionesDiasMinimos: '150.0000',
  periodosAnterioresMaximos: '2.0000',
};

/** Un recibo por mes entre dos meses (AAAA-MM), de Q4,200. */
function mensuales(desde: string, hasta: string): ReciboHistorico[] {
  const recibos: ReciboHistorico[] = [];
  let [anio = 0, mes = 1] = desde.split('-').map(Number);
  while (`${anio}-${String(mes).padStart(2, '0')}` <= hasta) {
    const inicio = `${anio}-${String(mes).padStart(2, '0')}-01`;
    recibos.push({ desde: inicio, hasta: ultimoDiaDelMes(inicio), baseOrdinaria: 420_000, baseVacaciones: 420_000 });
    [anio, mes] = mes === 12 ? [anio + 1, 1] : [anio, mes + 1];
  }
  return recibos;
}

function entrada(cambios: Partial<EntradaDeFiniquito>): EntradaDeFiniquito {
  return {
    fechaDeFin: '2026-10-15',
    antiguedadDesde: '2020-01-01',
    prestaciones: ['aguinaldo', 'bono_14'],
    salarioMensualVigente: 420_000,
    salariosPorFecha: [],
    historial: [],
    pagos: [],
    goces: [],
    provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
    configuracion: {
      baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
      periodoAnterior: 'ventana_o_historial',
      divisorAnual: 365,
      diasPorMes: 30,
      vacacionesConMinimoDeDias: false,
      mesesDelPromedioDeVacaciones: 12,
    },
    cifras: CIFRAS,
    ...cambios,
  };
}

const periodosDe = (e: EntradaDeFiniquito, prestacion: 'aguinaldo' | 'bono_14') =>
  calcularFiniquito(e)
    .computos.filter((c) => c.prestacion === prestacion)
    .map((c) => c.periodoDePrestacion);

describe('la cobertura del historial mide cada período desde su inicio o la antigüedad', () => {
  const parcial = entrada({ historial: mensuales('2025-01', '2026-09') });

  it('con historial parcial paga el período anterior que el sistema cubrió entero y omite el que no', () => {
    expect(periodosDe(parcial, 'bono_14')).toEqual(['2025-07-01', '2026-07-01']);
    expect(periodosDe(parcial, 'aguinaldo')).toEqual(['2025-12-01']);
  });

  it('avisa los períodos omitidos por falta de historial', () => {
    const { avisos } = calcularFiniquito(parcial);
    const detalles = avisos.filter((a) => a.codigo === 'periodo_anterior_sin_historial').map((a) => a.detalle);
    expect(detalles).toContain('aguinaldo 2024-12-01');
    expect(detalles).toContain('bono_14 2024-07-01');
  });

  it('un período que empieza antes de la antigüedad se mide desde la antigüedad', () => {
    const e = entrada({ antiguedadDesde: '2025-01-01', historial: mensuales('2025-01', '2026-09') });
    expect(periodosDe(e, 'bono_14')).toEqual(['2024-07-01', '2025-07-01', '2026-07-01']);
  });

  it('si el inmediato anterior se omite, no calcula el anterior a ese aunque haya recibos', () => {
    const e = entrada({
      historial: mensuales('2020-01', '2026-09'),
      configuracion: { ...entrada({}).configuracion, periodoAnterior: 'solo_ventana' },
    });
    expect(periodosDe(e, 'aguinaldo')).toEqual(['2025-12-01']);
    expect(periodosDe(e, 'bono_14')).toEqual(['2026-07-01']);
  });
});

describe('vacaciones de quien lleva más de 5 años', () => {
  const vacaciones = (cambios: Partial<EntradaDeFiniquito>) =>
    calcularFiniquito(entrada({ prestaciones: ['vacaciones'], fechaDeFin: '2026-06-30', ...cambios })).computos.find(
      ({ prestacion }) => prestacion === 'vacaciones',
    )!;
  const goces = (hasta: number[]) => hasta.map((anio) => ({ hasta: `${anio}-04-30`, dias: '15.00' }));
  const anteriores = { antiguedadDesde: '2019-03-01', historial: mensuales('2019-03', '2026-06') };

  it('con 7 años y un goce por año no rebaja el año en curso ni deja pendientes', () => {
    const computo = vacaciones({ ...anteriores, goces: goces([2020, 2021, 2022, 2023, 2024, 2025, 2026]) });
    expect(computo.diasGozados).toBe('0.00');
    expect(computo.diasPendientesIniciales).toBe('0.00');
  });

  it('si falta el goce del último año, queda ese año pendiente', () => {
    const computo = vacaciones({ ...anteriores, goces: goces([2020, 2021, 2022, 2023, 2024, 2025]) });
    expect(computo.diasPendientesIniciales).toBe('15.00');
    expect(computo.diasGozados).toBe('0.00');
  });

  it('nunca deja más de 5 años pendientes', () => {
    const computo = vacaciones({ ...anteriores, goces: [] });
    expect(computo.diasPendientesIniciales).toBe('75.00');
  });

  it('con historial incompleto, el goce del año en curso paga el derecho del año anterior', () => {
    const base = { antiguedadDesde: '2019-03-01', historial: [] };
    expect(vacaciones({ ...base, goces: goces([2026]) }).diasGozados).toBe('0.00');
    expect(vacaciones({ ...base, goces: [{ hasta: '2026-04-30', dias: '20.00' }] }).diasGozados).toBe('5.00');
  });
});
