import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { aguinaldoDe } from './aguinaldo.js';
import { bancoDeAAlCierre, bancoDeAHoy, BANCO_FINAL_DE_C, bancoDeBAlCierre, gastoDeAguinaldo } from './cifras.js';
import { EMPRESA_A, EMPRESA_B, EMPRESA_C } from './datos.js';
import { pagosDeEnero, planDeLaOficina } from './plan.js';

const planCon = (dia: string, empresa = EMPRESA_A) => planDeLaOficina(calendarioDeLaDemo(dia, dia), empresa);
const alCierre = (dia: string) => planCon(dia).meses.map((mes) => bancoDeAAlCierre(planCon(dia), mes));

describe('las cifras escritas de la oficina', () => {
  it('A va de septiembre a diciembre con los saldos del diseño y el aguinaldo en diciembre', () => {
    const plan = planCon('2027-01-04');
    expect(plan.fechaDeInicio).toBe('2026-09-01');
    expect(alCierre('2027-01-04')).toEqual([6_979_266, 7_760_032, 8_540_798, 9_067_263]);
    expect(aguinaldoDe(plan)).toMatchObject({ mes: '2026-11', montos: [104_712, 149_589] });
  });

  it('en enero paga lo que ya venció: 88,322.63 desde el 14 y 86,537.63 desde el 19', () => {
    expect(bancoDeAHoy(planCon('2027-01-04'))).toBe(9_067_263);
    expect(bancoDeAHoy(planCon('2027-01-15'))).toBe(8_832_263);
    expect(bancoDeAHoy(planCon('2027-01-20'))).toBe(8_653_763);
    expect(pagosDeEnero(planCon('2027-01-04'))).toEqual({ impuestos: null, cuotas: null });
  });

  it('el gasto de aguinaldo de A es 3,400.00 con diciembre y 3,409.32 de agosto a noviembre', () => {
    expect(gastoDeAguinaldo(planCon('2027-01-04'))).toBe(340_000);
    expect(gastoDeAguinaldo(planCon('2026-12-21'))).toBe(340_932);
  });

  it('B termina en 33,000.00 y C en 33,100.00', () => {
    const b = planCon('2027-01-04', EMPRESA_B);
    expect(b.meses.map(({ mes }) => mes)).toEqual(['2026-11', '2026-12']);
    expect(bancoDeBAlCierre(b.meses[1]!)).toBe(3_300_000);
    expect(planCon('2027-01-04', EMPRESA_C).meses).toHaveLength(2);
    expect(BANCO_FINAL_DE_C).toBe(3_310_000);
  });
});
