import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, SaldoInicialDeFiniquito } from './tipos.js';

/**
 * GOCE-0 (prueba 16 del plan): antigüedad 1-mar-2026, corte 31-dic-2026, 5 días ya gozados por adelantado y fin el
 * 31-may-2027. El año que corría al corte se cumple después de él.
 */
const SALDO: SaldoInicialDeFiniquito = {
  fechaDeCorte: '2026-12-31',
  diasDeVacacionesPendientes: '0.00',
  diasGozadosACuenta: '5.00',
  aguinaldoPagadoDelPeriodo: 0,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 0,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 0,
  ordinarioDesdeJul: 0,
  promedioDiarioDeVacaciones: 10_000,
};

function entrada(saldo: Partial<SaldoInicialDeFiniquito>, cambios: Partial<EntradaDeFiniquito> = {}) {
  return {
    fechaDeFin: '2027-05-31',
    antiguedadDesde: '2026-03-01',
    prestaciones: ['vacaciones'],
    salarioMensualVigente: null,
    salariosPorFecha: [],
    historial: [{ desde: '2027-01-01', hasta: '2027-05-31', baseOrdinaria: 1_500_000, baseVacaciones: 1_500_000 }],
    pagos: [],
    goces: [],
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
    saldoInicial: { ...SALDO, ...saldo },
    ...cambios,
  } satisfies EntradaDeFiniquito;
}

const vacaciones = (datos: EntradaDeFiniquito) => {
  const { computos, avisos } = calcularFiniquito(datos);
  const computo = computos[0] as ComputoDeFiniquito;
  return { ...computo, codigos: avisos.map(({ codigo }) => codigo) };
};

const SOBRE = 'vacaciones_adelantadas_sobre_el_derecho';

describe('finiquito con vacaciones gozadas por adelantado antes del corte', () => {
  it('quien cumple el año después del corte: 15 − 5 de aquel año más lo proporcional, 13.78 días', () => {
    const computo = vacaciones(entrada({}));

    expect(computo.diasPendientesIniciales).toBe('10.00');
    expect(computo.diasGozados).toBe('0.00');
    expect(computo.parametros).toMatchObject({ diasPagados: '13.78', diasACuentaDelSaldoInicial: '5.00' });
    expect(computo.codigos).not.toContain(SOBRE);
  });

  it('sin el dato se pagarían 18.78 días y el cómputo no lo nombra', () => {
    const computo = vacaciones(entrada({ diasGozadosACuenta: null }));

    expect(computo.parametros['diasPagados']).toBe('18.78');
    expect(computo.parametros).not.toHaveProperty('diasACuentaDelSaldoInicial');
  });

  it('quien se va en el mismo año: se restan de lo proporcional y no de los pendientes', () => {
    const computo = vacaciones(entrada({ diasDeVacacionesPendientes: '4.00' }, { fechaDeFin: '2027-02-28' }));

    expect(computo.diasGozados).toBe('5.00');
    expect(computo.diasPendientesIniciales).toBe('4.00');
    expect(computo.parametros['diasPagados']).toBe('14.00');
  });

  it('más días adelantados que lo proporcional: el exceso no se cobra a los pendientes y se avisa', () => {
    const computo = vacaciones(
      entrada({ diasDeVacacionesPendientes: '4.00', diasGozadosACuenta: '14.00' }, { fechaDeFin: '2027-01-31' }),
    );

    expect(computo.parametros['diasPagados']).toBe('4.00');
    expect(computo.codigos).toContain(SOBRE);
  });

  it('más días adelantados que el año cumplido: solo descuentan ese año y se avisa', () => {
    const computo = vacaciones(entrada({ diasDeVacacionesPendientes: '2.00', diasGozadosACuenta: '20.00' }));

    expect(computo.diasPendientesIniciales).toBe('2.00');
    expect(computo.parametros['diasPagados']).toBe('5.78');
    expect(computo.codigos).toContain(SOBRE);
  });

  it('se suman a los goces posteriores al corte', () => {
    const computo = vacaciones(entrada({}, { goces: [{ hasta: '2027-04-15', dias: '3.00' }] }));

    expect(computo.parametros['diasPagados']).toBe('10.78');
  });
});
