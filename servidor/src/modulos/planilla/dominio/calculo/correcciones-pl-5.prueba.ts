import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  SEMANA,
  asignadoDe,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { calcularRecibo } from './motor.js';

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
  const dia = { fecha: '2026-05-01', nombre: 'Día del Trabajo', medioDia: false, origen: 'ley' } as const;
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
