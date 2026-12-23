import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  SEMANA,
  asignadoDe,
  codigosDeAviso,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { calcularRecibo } from './motor.js';

const PERIODO_DE_MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };
const PRIMERA = { desde: '2026-03-01', hasta: '2026-03-15' };
const SEGUNDA = { desde: '2026-03-16', hasta: '2026-03-31' };
const CON_SALARIO_NUEVO = { ...CONDICION_DE_SUELDO, salarioBase: 500_000 };

describe('conceptos de monto fijo sin proporcional con cambio de condición a mitad del período', () => {
  it('el anticipo se descuenta una sola vez, no por tramo', () => {
    const anticipo = () => asignadoDe('anticipo', { valor: '100.00' });
    const recibo = reciboDe(
      entradaDeEjemplo({
        tramos: [
          tramoDe(PRIMERA, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), anticipo()]),
          tramoDe(SEGUNDA, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), anticipo()]),
        ],
      }),
    );

    expect(montoDe(recibo, 'ANTICIPO')).toBe(10_000);
  });

  it('un sueldo no proporcional se paga una vez, con el valor del último tramo', () => {
    const sueldo = () => asignadoDe('sueldo_ordinario', {}, { proporcional: false });
    const recibo = reciboDe(
      entradaDeEjemplo({
        tramos: [tramoDe(PRIMERA, CONDICION_DE_SUELDO, [sueldo()]), tramoDe(SEGUNDA, CON_SALARIO_NUEVO, [sueldo()])],
      }),
    );

    expect(montoDe(recibo, 'SUELDO')).toBe(500_000);
  });
});

describe('jornalero sin días, sin recibo (art. 88)', () => {
  it('un descuento asignado o un ISR en cero no generan un recibo en blanco', () => {
    const entrada = entradaDeJornalero();
    const tramo = tramoDe(SEMANA, CONDICION_DE_JORNAL, [
      asignadoDe('jornal'),
      asignadoDe('anticipo', { valor: '50.00' }),
    ]);

    const resultado = calcularRecibo({ ...entrada, tramos: [tramo] });

    expect(resultado).toEqual({ hayRecibo: false, aviso: { codigo: 'jornalero_sin_dias', detalle: null } });
  });
});

describe('bonificación con los días reales del mes', () => {
  it('febrero completo paga los Q250 de ley y no Q233.33', () => {
    const periodo = { desde: '2026-02-01', hasta: '2026-02-28' };
    const base = entradaDeEjemplo({ periodo });
    const recibo = reciboDe({ ...base, configuracion: { ...base.configuracion, diasPorMes: null } });

    expect(recibo.diasPagados).toBe('28.00');
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(25_000);
  });
});

describe('séptimo y asuetos del sueldo semanal', () => {
  const condicion = { ...CONDICION_DE_SUELDO, salarioBase: 70_000, unidadDelSalario: 'semana' } as const;
  const dia = {
    fecha: '2026-05-01',
    nombre: 'Día del Trabajo',
    medioDia: false,
    aplicaA: 'todos',
    origen: 'ley',
  } as const;
  const semana = { desde: '2026-04-27', hasta: '2026-05-03' };

  it('paga el asueto con el salario diario y no paga séptimo', () => {
    const entrada = entradaDeEjemplo({
      periodo: semana,
      periodicidad: 'semanal',
      tramos: [tramoDe(semana, condicion, [asignadoDe('sueldo_ordinario')])],
      asuetos: [dia],
    });
    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'SUELDO')).toBe(70_000);
    expect(montoDe(recibo, 'ASUETO')).toBe(10_000);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(0);
  });
});

describe('ISR mensual en cuatro planillas semanales (C10)', () => {
  const sueldoSemanal = { ...CONDICION_DE_SUELDO, salarioBase: 100_000, unidadDelSalario: 'semana' } as const;
  const semanas = [
    { desde: '2026-03-02', hasta: '2026-03-08' },
    { desde: '2026-03-09', hasta: '2026-03-15' },
    { desde: '2026-03-16', hasta: '2026-03-22' },
    { desde: '2026-03-23', hasta: '2026-03-29' },
  ];

  it('las cuatro semanas retienen exactamente el monto del mes', () => {
    let aplicado = 0;
    const retenido: number[] = [];
    for (const semana of semanas) {
      const recibo = reciboDe(
        entradaDeEjemplo({
          periodo: semana,
          periodicidad: 'semanal',
          tramos: [
            tramoDe(semana, sueldoSemanal, [asignadoDe('sueldo_ordinario'), asignadoDe('isr', { valor: '400.00' })]),
          ],
          aplicadoEnElMes: new Map([['isr', aplicado]]),
        }),
      );
      retenido.push(montoDe(recibo, 'ISR'));
      aplicado += montoDe(recibo, 'ISR');
    }

    expect(retenido.slice(0, 3)).toEqual([9_032, 9_032, 9_032]);
    expect(aplicado).toBe(40_000);
  });
});

describe('ISR con una planilla previa del mes aún sin aprobar', () => {
  it('la planilla de cierre solo retiene lo que falta si lo pendiente cuenta como aplicado', () => {
    const sueldoSemanal = { ...CONDICION_DE_SUELDO, salarioBase: 100_000, unidadDelSalario: 'semana' } as const;
    const semana = { desde: '2026-03-23', hasta: '2026-03-29' };
    const cierre = (aplicado: number) =>
      reciboDe(
        entradaDeEjemplo({
          periodo: semana,
          periodicidad: 'semanal',
          tramos: [
            tramoDe(semana, sueldoSemanal, [asignadoDe('sueldo_ordinario'), asignadoDe('isr', { valor: '400.00' })]),
          ],
          aplicadoEnElMes: new Map([['isr', aplicado]]),
        }),
      );

    // Tres semanas previas de Q90.32, una de ellas pendiente: si se ignora, el cierre retiene Q90.32 de más.
    expect(montoDe(cierre(27_096), 'ISR')).toBe(12_904);
    expect(montoDe(cierre(18_064), 'ISR')).toBe(21_936);
  });
});

describe('sueldo mensual contra el mínimo mensual publicado', () => {
  const agricola = { ...CONDICION_DE_SUELDO, actividad: 'agricola' } as const;
  const conSueldo = (salarioBase: number) =>
    reciboDe(
      entradaDeEjemplo({
        minimoDiario: 12_464,
        minimoMensual: 379_120,
        tramos: [tramoDe(PERIODO_DE_MARZO, { ...agricola, salarioBase }, [asignadoDe('sueldo_ordinario')])],
      }),
    );

  it('Q3,750 queda bajo el mínimo mensual de Q3,791.20 y avisa', () => {
    expect(codigosDeAviso(conSueldo(375_000))).toContain('salario_bajo_el_minimo');
  });

  it('el mínimo mensual publicado no avisa', () => {
    expect(codigosDeAviso(conSueldo(379_120))).not.toContain('salario_bajo_el_minimo');
  });
});

describe('sueldo semanal con asueto', () => {
  it('no suma el día de asueto a los siete del calendario', () => {
    const condicion = { ...CONDICION_DE_SUELDO, salarioBase: 70_000, unidadDelSalario: 'semana' } as const;
    const semana = { desde: '2026-04-27', hasta: '2026-05-03' };
    const recibo = reciboDe(
      entradaDeEjemplo({
        periodo: semana,
        periodicidad: 'semanal',
        tramos: [tramoDe(semana, condicion, [asignadoDe('sueldo_ordinario')])],
        asuetos: [{ fecha: '2026-05-01', nombre: 'Día del Trabajo', medioDia: false, aplicaA: 'todos', origen: 'ley' }],
      }),
    );

    expect(recibo.diasPagados).toBe('7.00');
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(5_833);
  });
});

describe('suspensión del IGSS en varias novedades seguidas', () => {
  const suspension = (fecha: string, cantidad: string) =>
    novedadDe({ fecha, clase: 'ausencia', motivoDeAusencia: 'suspension_igss', conceptoId: null, cantidad });

  it('la segunda novedad continúa la incapacidad y no es un inicio nuevo', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({ novedades: [suspension('2026-03-02', '3'), suspension('2026-03-05', '2')] }),
    );

    expect(recibo.diasPagados).toBe('26.00');
  });
});

describe('permiso con goce del jornalero', () => {
  it('paga el día con el jornal además de contarlo como pagado', () => {
    const recibo = reciboDe(
      entradaDeJornalero({
        novedades: [
          ...diasDeJornal(3),
          novedadDe({
            fecha: '2026-03-05',
            clase: 'ausencia',
            motivoDeAusencia: 'permiso_con_goce',
            conceptoId: null,
            cantidad: '1',
          }),
        ],
      }),
    );

    expect(montoDe(recibo, 'JORNAL')).toBe(33_000 + 11_000);
  });
});
