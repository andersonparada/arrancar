import { describe, expect, it } from 'vitest';
import * as pago from './pago-aparte.js';

const DESCANSO = {
  causa: 'descanso_o_asueto' as const,
  horas: null,
  jornada: 800,
  parte: 10_000,
  extrasSinRevision: 0,
};

describe('con qué se paga aparte', () => {
  it('solo con conceptos de salario', () => {
    for (const naturaleza of ['salario_ordinario', 'salario_extraordinario', 'bonificacion_voluntaria']) {
      expect(() => pago.exigirConceptoDeSalario(naturaleza)).not.toThrow();
    }
    for (const naturaleza of ['aguinaldo', 'bono_14', 'reembolso', 'indemnizacion', 'comision', undefined]) {
      expect(() => pago.exigirConceptoDeSalario(naturaleza)).toThrow(/concepto de salario/);
    }
  });
});

describe('lo menos que manda la ley', () => {
  it('en descanso o asueto son las horas de su jornada, y medio día en proporción', () => {
    expect(pago.horasPorPagar(DESCANSO)).toBe(800);
    expect(pago.horasPorPagar({ ...DESCANSO, parte: 5000 })).toBe(400);
    expect(pago.horasPorPagar({ ...DESCANSO, causa: 'horas_sobre_el_maximo', horas: 150 })).toBe(150);
  });

  it('en descanso o asueto suma las extra que no esperan en otra revisión', () => {
    const dia = { horasExtra: 200, renglones: [], jornada: 800, enOtraRevision: [] };
    const porHora = [
      { forma: 'hora' as const, horas: 600 },
      { forma: 'hora' as const, horas: 400 },
    ];

    expect(pago.horasPorPagar({ ...DESCANSO, extrasSinRevision: pago.extrasSinRevision(dia) })).toBe(1000);
    expect(pago.extrasSinRevision({ ...dia, horasExtra: null, renglones: porHora })).toBe(200);
    expect(pago.extrasSinRevision({ ...dia, horasExtra: 500, enOtraRevision: [0, 100] })).toBe(400);
    expect(pago.extrasSinRevision({ ...dia, enOtraRevision: [200] })).toBe(0);
  });

  it('50 % más sobre la mayor de la hora mínima y la pactada, hacia arriba al centavo', () => {
    const minimo = { centavos: 13_000, horas: 800 };

    expect(pago.pisoDeLey(800, [minimo])).toBe(19_500);
    expect(pago.pisoDeLey(800, [minimo, { centavos: 2000, horas: 100 }])).toBe(24_000);
    expect(pago.pisoDeLey(100, [{ centavos: 10_001, horas: 800 }])).toBe(1876);
    expect(pago.pisoDeLey(800, [])).toBeNull();
  });

  it('avisa si es menos, y si no hubo con qué comprobarlo', () => {
    const revisado = { monto: 100, piso: 19_500, sinMinimo: false, sinPrecio: false };

    expect(pago.avisoDelPago(revisado)?.mensaje).toContain('al menos Q195.00');
    expect(pago.avisoDelPago({ ...revisado, monto: 19_500 })).toBeNull();
    const sinNada = { monto: 100, piso: null, sinMinimo: true, sinPrecio: false };
    expect(pago.avisoDelPago(sinNada)?.codigo).toBe('pago_sin_comprobar');
    expect(pago.pagaMenosDeLoDeLey(sinNada)).toBe(false);
    const sinPrecio = pago.avisoDelPago({ ...revisado, monto: 19_500, sinPrecio: true });
    expect(sinPrecio?.mensaje).toContain('falta el precio de la labor');
  });

  it('avisa si el monto señalado es de otra fecha', () => {
    expect(pago.avisoDeOtraFecha('2026-03-15', '2026-03-15')).toBeNull();
    expect(pago.avisoDeOtraFecha('2026-02-01', '2026-03-15')?.mensaje).toContain('01/02/2026');
  });
});
