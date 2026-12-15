import { describe, expect, it } from 'vitest';
import { ultimoDiaDelMes } from '../../periodos-de-planilla.js';
import { calcularFiniquito } from './finiquito.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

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

/** Un recibo por mes, de `desde` a `hasta` (formato AAAA-MM), con la base dada por mes. */
function mensuales(rango: { desde: string; hasta: string }, base: (mes: string) => number): ReciboHistorico[] {
  const recibos: ReciboHistorico[] = [];
  for (let mes = rango.desde; mes <= rango.hasta;) {
    recibos.push({
      desde: `${mes}-01`,
      hasta: ultimoDiaDelMes(`${mes}-01`),
      baseOrdinaria: base(mes),
      baseVacaciones: base(mes),
    });
    const [anio = 0, numero = 1] = mes.split('-').map(Number);
    mes = numero === 12 ? `${anio + 1}-01` : `${anio}-${String(numero + 1).padStart(2, '0')}`;
  }
  return recibos;
}

/** Sueldo fijo de Q4,200; por omisión sin historial en el sistema (la empresa empezó a usarlo después). */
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
    configuracion: CONFIGURACION,
    cifras: CIFRAS,
    ...cambios,
  };
}

const periodosDe = (computos: ComputoDeFiniquito[], prestacion: 'aguinaldo' | 'bono_14') =>
  computos.filter((c) => c.prestacion === prestacion).map((c) => c.periodoDePrestacion);

const codigos = (avisos: { codigo: string }[]) => avisos.map(({ codigo }) => codigo);

describe('el período anterior de aguinaldo y Bono 14 (P-37, 2026-12-14)', () => {
  it('baja el 15 de octubre con sueldo fijo y sin historial: no paga el anterior y avisa por período', () => {
    const { computos, avisos } = calcularFiniquito(entrada({}));
    expect(periodosDe(computos, 'aguinaldo')).toEqual(['2025-12-01']);
    expect(periodosDe(computos, 'bono_14')).toEqual(['2026-07-01']);
    const sinHistorial = avisos.filter(({ codigo }) => codigo === 'periodo_anterior_sin_historial');
    expect(sinHistorial.map(({ detalle }) => detalle)).toEqual([
      'aguinaldo 2024-12-01',
      'aguinaldo 2023-12-01',
      'bono_14 2025-07-01',
      'bono_14 2024-07-01',
    ]);
    expect(codigos(avisos)).toContain('sin_historial_completo');
  });

  it('baja el 10 de diciembre sin historial: paga el aguinaldo anterior porque está en su ventana', () => {
    const { computos, avisos } = calcularFiniquito(entrada({ fechaDeFin: '2026-12-10' }));
    const anterior = computos.find((c) => c.periodoDePrestacion === '2025-12-01')!;
    expect(anterior).toMatchObject({ calculado: 420_000, yaPagado: 0, monto: 420_000 });
    expect(avisos).toContainEqual({
      codigo: 'prestacion_anterior_sin_pago_registrado',
      detalle: 'aguinaldo 2025-12-01',
    });
    expect(periodosDe(computos, 'bono_14')).toEqual(['2026-07-01']);
  });

  it('baja el 10 de julio con el Bono 14 anterior sin pagar: lo paga completo y avisa', () => {
    const { computos, avisos } = calcularFiniquito(entrada({ fechaDeFin: '2026-07-10' }));
    const anterior = computos.find((c) => c.periodoDePrestacion === '2025-07-01')!;
    expect(anterior).toMatchObject({ prestacion: 'bono_14', monto: 420_000 });
    expect(codigos(avisos)).toContain('prestacion_anterior_sin_pago_registrado');
  });

  it('con un aumento en enero y la baja en febrero, el Bono 14 y el aguinaldo ya pagados dan 0 de residuo', () => {
    const historial = mensuales({ desde: '2025-03', hasta: '2027-02' }, (mes) =>
      mes >= '2027-01' ? 450_000 : 400_000,
    );
    const { computos } = calcularFiniquito(
      entrada({
        fechaDeFin: '2027-02-10',
        antiguedadDesde: '2025-03-01',
        salarioMensualVigente: 450_000,
        salariosPorFecha: [
          { desde: '2025-03-01', salarioMensual: 400_000 },
          { desde: '2027-01-01', salarioMensual: 450_000 },
        ],
        historial,
        pagos: [
          { prestacion: 'bono_14', periodo: '2025-07-01', monto: 400_000 },
          { prestacion: 'aguinaldo', periodo: '2025-12-01', monto: 400_000 },
        ],
      }),
    );
    const anteriores = computos.filter((c) => ['2025-07-01', '2025-12-01'].includes(c.periodoDePrestacion ?? ''));
    expect(anteriores).toHaveLength(2);
    expect(anteriores.map((c) => c.monto)).toEqual([0, 0]);
    expect(anteriores.map((c) => c.salarioUsado)).toEqual([400_000, 400_000]);
    const enCurso = computos.find((c) => c.periodoDePrestacion === '2026-12-01')!;
    expect(enCurso.metodo).toBe('salario_vigente');
  });

  it('un período completo da exactamente el 100 % con divisor 360', () => {
    const { computos } = calcularFiniquito(
      entrada({
        fechaDeFin: '2026-11-30',
        antiguedadDesde: '2024-01-01',
        prestaciones: ['aguinaldo'],
        configuracion: { ...CONFIGURACION, divisorAnual: 360 },
        historial: mensuales({ desde: '2024-01', hasta: '2026-11' }, () => 420_000),
      }),
    );
    expect(computos.find((c) => c.periodoDePrestacion === '2025-12-01')).toMatchObject({ calculado: 420_000 });
  });

  it('un período completo de año bisiesto da exactamente el 100 % con divisor 365', () => {
    const { computos } = calcularFiniquito(
      entrada({
        fechaDeFin: '2024-11-30',
        antiguedadDesde: '2023-01-01',
        prestaciones: ['aguinaldo'],
        historial: mensuales({ desde: '2023-01', hasta: '2024-11' }, () => 420_000),
      }),
    );
    expect(computos.find((c) => c.periodoDePrestacion === '2023-12-01')).toMatchObject({ calculado: 420_000 });
  });

  it('un período parcial nunca pasa del 100 % aunque el divisor sea menor que sus días', () => {
    const { computos } = calcularFiniquito(
      entrada({
        fechaDeFin: '2026-11-29',
        antiguedadDesde: '2024-01-01',
        prestaciones: ['aguinaldo'],
        configuracion: { ...CONFIGURACION, divisorAnual: 360 },
        historial: mensuales({ desde: '2024-01', hasta: '2026-11' }, () => 0),
      }),
    );
    const enCurso = computos.find((c) => c.periodoDePrestacion === '2025-12-01')!;
    expect(enCurso.calculado).toBe(420_000);
  });

  describe('las tres opciones de planilla.finiquito.periodo_anterior', () => {
    const conHistorial = mensuales({ desde: '2020-01', hasta: '2026-10' }, () => 420_000);
    const con = (periodoAnterior: 'siempre' | 'solo_ventana' | 'ventana_o_historial', cambios = {}) =>
      calcularFiniquito(
        entrada({ prestaciones: ['aguinaldo'], configuracion: { ...CONFIGURACION, periodoAnterior }, ...cambios }),
      );

    it('siempre: calcula el anterior fuera de la ventana y sin historial, y avisa que no hay pago registrado', () => {
      const { computos, avisos } = con('siempre');
      expect(periodosDe(computos, 'aguinaldo')).toContain('2024-12-01');
      expect(codigos(avisos)).toContain('prestacion_anterior_sin_pago_registrado');
    });

    it('solo_ventana: no lo calcula fuera de la ventana aunque haya historial, y avisa', () => {
      const { computos, avisos } = con('solo_ventana', { historial: conHistorial });
      expect(periodosDe(computos, 'aguinaldo')).not.toContain('2024-12-01');
      expect(codigos(avisos)).toContain('periodo_anterior_sin_historial');
    });

    it('solo_ventana: dentro de la ventana lo calcula', () => {
      const { computos } = con('solo_ventana', { fechaDeFin: '2027-01-20' });
      expect(periodosDe(computos, 'aguinaldo')).toContain('2025-12-01');
    });

    it('ventana_o_historial: con historial desde la antigüedad lo calcula fuera de la ventana y avisa del pago', () => {
      const { computos, avisos } = con('ventana_o_historial', { historial: conHistorial });
      expect(periodosDe(computos, 'aguinaldo')).toContain('2024-12-01');
      expect(codigos(avisos)).toContain('prestacion_anterior_sin_pago_registrado');
    });

    it('ventana_o_historial: sin historial ni ventana no lo calcula', () => {
      const { computos } = con('ventana_o_historial');
      expect(periodosDe(computos, 'aguinaldo')).toEqual(['2025-12-01']);
    });
  });

  it('mira hacia atrás solo hasta el máximo de la ley', () => {
    const historial = mensuales({ desde: '2020-01', hasta: '2026-10' }, () => 420_000);
    const una = calcularFiniquito(
      entrada({ prestaciones: ['aguinaldo'], historial, cifras: { ...CIFRAS, periodosAnterioresMaximos: '1.0000' } }),
    );
    expect(periodosDe(una.computos, 'aguinaldo')).toEqual(['2024-12-01', '2025-12-01']);
    const dos = calcularFiniquito(entrada({ prestaciones: ['aguinaldo'], historial }));
    expect(periodosDe(dos.computos, 'aguinaldo')).toEqual(['2023-12-01', '2024-12-01', '2025-12-01']);
  });
});
