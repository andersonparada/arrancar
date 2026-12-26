import { describe, expect, it } from 'vitest';
import {
  avisosDelDiaAdelantado,
  exigirDiaNoMuyAnterior,
  primerDiaAceptado,
  type PeriodoDelRecibo,
} from './limite-del-dia-de-entrega.js';

const de = (desde: string, finDeLaRelacion: string | null = null): PeriodoDelRecibo => ({
  nombre: 'Marta',
  desde,
  finDeLaRelacion,
});

describe('límite hacia atrás del día de entrega', () => {
  it('acepta desde 31 días antes del inicio de la planilla', () => {
    expect(primerDiaAceptado('2026-12-01')).toBe('2026-10-31');
    expect(primerDiaAceptado('2026-12-16')).toBe('2026-11-15');
    expect(primerDiaAceptado('2027-01-01')).toBe('2026-12-01');
    const planilla = [de('2026-12-01')];

    expect(() => exigirDiaNoMuyAnterior(planilla, { dia: '2026-10-31', campo: 'fecha' })).not.toThrow();
    expect(() => exigirDiaNoMuyAnterior(planilla, { dia: '2026-10-30', campo: 'fecha' })).toThrow(
      'La fecha 30/10/2026 es demasiado anterior a la planilla, que empieza el 01/12/2026. Se acepta desde el ' +
        '31/10/2026. Revise el día, el mes y el año. Si entregó dinero antes, regístrelo como anticipo.',
    );
  });

  it('con varias planillas manda el inicio más reciente', () => {
    const planillas = [de('2026-11-01'), de('2026-12-01')];

    expect(() => exigirDiaNoMuyAnterior(planillas, { dia: '2026-10-15', campo: 'fecha' })).toThrow('01/12/2026');
  });

  it('avisa antes del inicio, con el mes del ISR si lo hay, y nada desde el inicio', () => {
    const planilla = [de('2026-12-01')];

    expect(avisosDelDiaAdelantado(planilla, { dia: '2026-12-01', conIsr: true })).toEqual([]);
    expect(avisosDelDiaAdelantado(planilla, { dia: '2026-11-28', conIsr: false })[0]?.detalle).toBe(
      'El 28/11/2026 es anterior al inicio de la planilla (01/12/2026). Siga solo si de verdad se pagó por adelantado, ' +
        'por ejemplo vacaciones o aguinaldo.',
    );
    expect(avisosDelDiaAdelantado(planilla, { dia: '2026-11-28', conIsr: true })[0]?.detalle).toMatch(
      / El ISR retenido se contará en noviembre de 2026\.$/,
    );
  });

  it('en un finiquito avisa además el día anterior al fin de la relación', () => {
    const avisos = avisosDelDiaAdelantado([de('2026-12-01', '2026-12-15')], { dia: '2026-12-10', conIsr: false });

    expect(avisos.map(({ codigo }) => codigo)).toEqual(['antes_del_fin_de_la_relacion']);
    expect(avisos[0]?.detalle).toContain('Marta: el 10/12/2026 es anterior al fin de su relación (15/12/2026)');
  });

  it('avisa de un día anterior a lo trabajado que se paga, salvo que ya avise que es antes de la planilla', () => {
    const periodos = [
      { ...de('2026-12-21'), ultimaLabor: '2026-12-26' },
      { ...de('2026-12-21'), ultimaLabor: null },
    ];
    const avisos = (dia: string) => avisosDelDiaAdelantado(periodos, { dia, conIsr: false });

    expect(avisos('2026-12-22')).toEqual([
      {
        codigo: 'antes_de_lo_trabajado',
        detalle:
          'El 22/12/2026 es anterior a trabajos incluidos en este pago (el último es del 26/12/2026). Revise la ' +
          'fecha: el recibo saldrá con ese día. Si solo adelantó una parte, eso se registra como anticipo.',
      },
    ]);
    expect(avisos('2026-12-26')).toEqual([]);
    expect(avisos('2026-12-19').map(({ codigo }) => codigo)).toEqual(['antes_del_inicio_de_la_planilla']);
  });
});
