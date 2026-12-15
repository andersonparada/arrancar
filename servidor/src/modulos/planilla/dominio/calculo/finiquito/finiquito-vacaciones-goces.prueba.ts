import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

const mensuales = (): ReciboHistorico[] =>
  Array.from({ length: 15 }, (_, i) => {
    const total = 2024 * 12 + 2 + i;
    const [anio, mes] = [Math.floor(total / 12), (total % 12) + 1];
    const texto = `${anio}-${String(mes).padStart(2, '0')}`;
    return { desde: `${texto}-01`, hasta: `${texto}-28`, baseOrdinaria: 300_000, baseVacaciones: 300_000 };
  });

/** Entró el 2024-03-01 y termina el 2025-06-30: un año completo y 122 días del segundo. */
const entrada = (goces: EntradaDeFiniquito['goces']): EntradaDeFiniquito => ({
  fechaDeFin: '2025-06-30',
  antiguedadDesde: '2024-03-01',
  prestaciones: ['vacaciones'],
  salarioMensualVigente: 300_000,
  salariosPorFecha: [],
  historial: mensuales(),
  pagos: [],
  goces,
  provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
  configuracion: {
    baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
    periodoAnterior: 'ventana_o_historial',
    divisorAnual: 365,
    diasPorMes: 30,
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

const vacaciones = (goces: EntradaDeFiniquito['goces']) =>
  calcularFiniquito(entrada(goces)).computos.find(({ prestacion }) => prestacion === 'vacaciones')!;

describe('finiquito: los goces abonan al saldo más antiguo', () => {
  it('lo gozado en abril por el primer año no se descuenta otra vez del año en curso', () => {
    const computo = vacaciones([{ hasta: '2025-04-30', dias: '15.00' }]);

    expect(computo.diasPendientesIniciales).toBe('0.00');
    expect(computo.diasGozados).toBe('0.00');
    // Solo queda el derecho proporcional del año en curso: 15 × 122 ÷ 365 = 5.01 días.
    const diario = computo.salarioUsado;
    expect(Math.abs(computo.monto - diario * ((15 * 122) / 365))).toBeLessThanOrEqual(1);
  });

  it('un goce mayor que el saldo antiguo se carga al año en curso', () => {
    const computo = vacaciones([{ hasta: '2025-04-30', dias: '20.00' }]);
    expect(computo.diasPendientesIniciales).toBe('0.00');
    expect(computo.diasGozados).toBe('5.00');
  });

  it('un goce parcial deja pendiente lo que falta del año anterior', () => {
    const computo = vacaciones([{ hasta: '2025-04-30', dias: '10.00' }]);
    expect(computo.diasPendientesIniciales).toBe('5.00');
    expect(computo.diasGozados).toBe('0.00');
  });

  it('unas vacaciones ya compensadas por un finiquito anterior de la cadena abonan igual', () => {
    const sinAbono = vacaciones([]);
    const abonada = vacaciones([{ hasta: '2024-07-31', dias: '6.00' }]);
    expect(Number(abonada.diasPendientesIniciales)).toBe(Number(sinAbono.diasPendientesIniciales) - 6);
  });
});
